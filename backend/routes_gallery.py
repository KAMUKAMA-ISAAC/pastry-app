import asyncio
import io
import logging
import re
import unicodedata
from uuid import NAMESPACE_URL, uuid5

from asyncpg import UniqueViolationError
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile
from fastapi.responses import RedirectResponse
from PIL import Image
from pydantic import BaseModel, Field

from auth import require_permission
from db import db, now_iso, uid
from storage import delete_object, put_object, signed_url

router = APIRouter(prefix="/gallery", tags=["gallery"])
gallery_staff = require_permission("manageDesigns")
logger = logging.getLogger(__name__)
DEFAULT_CATEGORIES = ("Birthdays", "Weddings", "Graduation", "Introductions")
MAX_PHOTO_BYTES = 10 * 1024 * 1024
FORMATS = {"JPEG": ("jpg", "image/jpeg"), "PNG": ("png", "image/png"), "WEBP": ("webp", "image/webp")}


class CategoryInput(BaseModel):
    name: str = Field(min_length=1, max_length=80)


async def save_category(raw_name: str):
    name = " ".join(unicodedata.normalize("NFKC", raw_name).split())
    if not name or len(name) > 80:
        raise HTTPException(422, "Enter a category name of 1 to 80 characters.")
    category_id = uuid5(NAMESPACE_URL, f"pastry-quin-gallery:{name.casefold()}").hex
    record = {"id": category_id, "name": name, "created_at": now_iso()}
    try:
        await db.gallery_categories.insert_one(record)
    except UniqueViolationError:
        return await db.gallery_categories.find_one({"id": category_id}, {"_id": 0})
    return record


async def prepare_gallery():
    await db.gallery_photos.create_index("category_id")
    for name in DEFAULT_CATEGORIES:
        await save_category(name)


@router.get("/categories")
async def list_categories(_user=Depends(gallery_staff)):
    return [category async for category in db.gallery_categories.find({}, {"_id": 0}).sort("name")]


@router.post("/categories")
async def create_category(category: CategoryInput, _user=Depends(gallery_staff)):
    return await save_category(category.name)


@router.get("/photos")
async def list_photos(
    category_id: str = Query("", max_length=64),
    q: str = Query("", max_length=120),
    _user=Depends(gallery_staff),
):
    filters = {"is_deleted": {"$ne": True}}
    if category_id:
        filters["category_id"] = category_id
    if q.strip():
        filters["title"] = {"$regex": re.escape(q.strip()), "$options": "i"}
    return [
        photo async for photo in
        db.gallery_photos.find(filters, {"_id": 0, "storage_path": 0, "uploaded_by": 0}).sort("created_at", -1)
    ]


def check_photo(content: bytes):
    try:
        with Image.open(io.BytesIO(content)) as image:
            photo_format = image.format
            image.verify()
    except (OSError, SyntaxError, ValueError, Image.DecompressionBombError):
        raise HTTPException(415, "Choose a valid JPG, PNG, or WebP image.") from None
    if photo_format not in FORMATS:
        raise HTTPException(415, "Choose a JPG, PNG, or WebP image.")
    return FORMATS[photo_format]


@router.post("/photos", status_code=201)
async def upload_photo(
    category_id: str = Form(..., max_length=64),
    title: str = Form("", max_length=120),
    file: UploadFile = File(...),
    user=Depends(gallery_staff),
):
    if not await db.gallery_categories.find_one({"id": category_id}):
        raise HTTPException(404, "Choose an existing gallery category.")
    content = await file.read(MAX_PHOTO_BYTES + 1)
    if len(content) > MAX_PHOTO_BYTES:
        raise HTTPException(413, "Choose an image under 10 MB.")
    extension, content_type = await asyncio.to_thread(check_photo, content)
    photo = {
        "id": uid(),
        "category_id": category_id,
        "title": " ".join(title.split()),
        "created_at": now_iso(),
    }
    path = f"gallery/{photo['id']}.{extension}"
    try:
        await asyncio.to_thread(put_object, path, content, content_type)
    except Exception as error:
        logger.warning("Gallery storage upload failed (%s)", type(error).__name__)
        raise HTTPException(502, "Photo storage is temporarily unavailable. Please try again.") from None
    try:
        await db.gallery_photos.insert_one({**photo, "storage_path": path, "uploaded_by": user["id"]})
    except Exception:
        try:
            await asyncio.to_thread(delete_object, path)
        except Exception as error:
            logger.error("Gallery upload cleanup failed for %s (%s)", photo["id"], type(error).__name__)
        raise
    return photo


@router.get("/files/{photo_id}")
async def get_photo(photo_id: str, _user=Depends(gallery_staff)):
    photo = await db.gallery_photos.find_one(
        {"id": photo_id, "is_deleted": {"$ne": True}}, {"storage_path": 1}
    )
    if not photo:
        raise HTTPException(404, "Gallery photo not found.")
    return RedirectResponse(signed_url(photo["storage_path"]), status_code=302, headers={"Cache-Control": "private, no-store"})


@router.delete("/photos/{photo_id}", status_code=204)
async def delete_photo(photo_id: str, user=Depends(gallery_staff)):
    await db.gallery_photos.update_one(
        {"id": photo_id, "is_deleted": {"$ne": True}},
        {"$set": {"is_deleted": True, "deleted_at": now_iso(), "deleted_by": user["id"]}},
    )
    return Response(status_code=204)
