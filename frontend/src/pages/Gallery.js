import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ImagePlus, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import api, { fmtErr } from "../lib/api";
import CakePhoto from "../components/CakePhoto";
import { EmptyState, PageHeader } from "../components/ui-bits";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from "../components/ui/alert-dialog";
import { Dialog, DialogContent, DialogTitle } from "../components/ui/dialog";

const PHOTO_LIMIT = 10 * 1024 * 1024;

function AddCategoryDialog({ onSaved, onClose, trigger }) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      const { data } = await api.post("/gallery/categories", { name: name.trim() });
      onSaved(data);
      toast.success("Category saved");
    } catch (err) {
      setError(fmtErr(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent onCloseAutoFocus={(event) => { event.preventDefault(); trigger.current?.focus(); }} aria-describedby={undefined}
        className="w-[min(92vw,26rem)] max-w-none rounded-xl border-[#E9DED5] bg-[#FAF8F5]">
        <DialogTitle className="pr-7 font-serif text-2xl text-[#2B1B17]">Add category</DialogTitle>
        <form onSubmit={submit} className="grid gap-4">
          <div>
            <label className="pq-label" htmlFor="gallery-new-category">Category name</label>
            <input id="gallery-new-category" required maxLength={80} disabled={saving} value={name}
              onChange={(event) => setName(event.target.value)} className="pq-input" placeholder="e.g. Graduation" />
          </div>
          {error && <p role="alert" className="text-sm text-[#9E2A2B]">{error}</p>}
          <button type="submit" disabled={saving || !name.trim()} className="pq-btn-primary">
            {saving ? "Saving…" : "Save category"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function UploadPhotoDialog({ categories, selected, onCategory, onUploaded, onClose, trigger }) {
  const [categoryId, setCategoryId] = useState(selected);
  const [categoryName, setCategoryName] = useState("");
  const [addingCategory, setAddingCategory] = useState(categories.length === 0);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    if (!file || file.size > PHOTO_LIMIT) {
      setError("Choose a JPG, PNG, or WebP photo under 10 MB.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      let uploadCategory = categoryId;
      if (addingCategory) {
        const { data } = await api.post("/gallery/categories", { name: categoryName.trim() });
        uploadCategory = data.id;
        setCategoryId(data.id);
        setAddingCategory(false);
        onCategory(data);
      }
      const body = new FormData();
      body.append("category_id", uploadCategory);
      body.append("title", title.trim());
      body.append("file", file);
      await api.post("/gallery/photos", body);
      onUploaded(uploadCategory);
      toast.success("Photo added to the gallery");
    } catch (err) {
      setError(fmtErr(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent onCloseAutoFocus={(event) => { event.preventDefault(); trigger.current?.focus(); }} aria-describedby={undefined} className="w-[min(92vw,30rem)] max-w-none max-h-[85dvh] overflow-y-auto rounded-xl border-[#E9DED5] bg-[#FAF8F5]">
        <DialogTitle className="pr-7 font-serif text-2xl text-[#2B1B17]">Add cake photo</DialogTitle>
        <form onSubmit={submit} className="grid gap-4">
          <fieldset disabled={busy} className="grid gap-4">
            <div>
              {addingCategory ? (
                <>
                  <label className="pq-label" htmlFor="gallery-category-name">New category name</label>
                  <input id="gallery-category-name" required maxLength={80} value={categoryName}
                    onChange={(event) => setCategoryName(event.target.value)} className="pq-input" placeholder="e.g. Baby showers" />
                </>
              ) : (
                <>
                  <label className="pq-label" htmlFor="gallery-upload-category">Category</label>
                  <select id="gallery-upload-category" required value={categoryId} onChange={(event) => setCategoryId(event.target.value)} className="pq-input">
                    <option value="">Choose a category</option>
                    {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                  </select>
                </>
              )}
              {(categories.length > 0 || !addingCategory) && (
                <button type="button" className="mt-2 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[#765041] hover:underline"
                  onClick={() => setAddingCategory((value) => !value)}>
                  {!addingCategory && <Plus size={14} />}
                  {addingCategory ? "Use an existing category" : "Create a new category"}
                </button>
              )}
            </div>
            <div>
              <label className="pq-label" htmlFor="gallery-photo-title">Photo title (optional)</label>
              <input id="gallery-photo-title" maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)}
                className="pq-input" placeholder="e.g. White and gold graduation cake" />
            </div>
            <div>
              <label className="pq-label" htmlFor="gallery-photo-file">Cake photo</label>
              <input id="gallery-photo-file" required type="file" accept="image/jpeg,image/png,image/webp"
                onChange={(event) => setFile(event.target.files[0] || null)} className="pq-input text-sm" />
            </div>
          </fieldset>
          {error && <p role="alert" className="text-sm text-[#9E2A2B]">{error}</p>}
          <button type="submit" disabled={busy || (addingCategory && !categoryName.trim())} className="pq-btn-primary">
            <ImagePlus size={16} /> {busy ? "Uploading…" : "Add photo"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeletePhotoDialog({ photo, onClose, onDeleted, onCloseAutoFocus }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const removePhoto = async () => {
    setBusy(true);
    setError("");
    try {
      await api.delete(`/gallery/photos/${encodeURIComponent(photo.id)}`);
      onDeleted();
      toast.success("Photo deleted from the Gallery");
    } catch (err) {
      setError(fmtErr(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AlertDialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <AlertDialogContent onCloseAutoFocus={onCloseAutoFocus} className="w-[min(92vw,26rem)] rounded-xl border-[#E9DED5] bg-[#FAF8F5] p-5 sm:p-6">
        <AlertDialogTitle className="font-serif text-2xl text-[#2B1B17]">Delete cake photo?</AlertDialogTitle>
        <AlertDialogDescription className="break-words text-[#5A483E]">
          {photo.title ? `“${photo.title}” will be removed from the Gallery.` : "This photo will be removed from the Gallery."}
        </AlertDialogDescription>
        {error && <p role="alert" className="text-sm text-[#9E2A2B]">{error}</p>}
        <AlertDialogFooter className="gap-2 sm:space-x-0">
          <AlertDialogCancel disabled={busy} className="pq-btn-outline mt-0">Cancel</AlertDialogCancel>
          <button type="button" disabled={busy} className="pq-btn-primary !bg-[#9E2A2B] hover:!bg-[#812223]" onClick={removePhoto}>
            {busy ? "Deleting…" : "Delete photo"}
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export default function Gallery() {
  const [params, setParams] = useSearchParams();
  const category = params.get("category") || "";
  const search = params.get("q") || "";
  const [categories, setCategories] = useState([]);
  const [categoryError, setCategoryError] = useState("");
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [result, setResult] = useState(null);
  const [revision, setRevision] = useState(0);
  const [addingCategory, setAddingCategory] = useState(false);
  const [addingPhoto, setAddingPhoto] = useState(false);
  const [deletingPhoto, setDeletingPhoto] = useState(null);
  const categoryButton = useRef(null);
  const addButton = useRef(null);
  const deleteButton = useRef(null);
  const filterSelect = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    api.get("/gallery/categories", { signal: controller.signal })
      .then(({ data }) => setCategories(data))
      .catch((error) => { if (!controller.signal.aborted) setCategoryError(fmtErr(error)); })
      .finally(() => { if (!controller.signal.aborted) setLoadingCategories(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    api.get("/gallery/photos", { params: { category_id: category, q: search }, signal: controller.signal })
      .then(({ data }) => setResult({ category, search, revision, photos: data }))
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ category, search, revision, error: fmtErr(error) });
      });
    return () => controller.abort();
  }, [category, search, revision]);

  const updateFilter = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: key === "q" });
  };

  const onCategory = (created) => {
    setCategories((current) => [...current.filter(({ id }) => id !== created.id), created]
      .sort((left, right) => left.name.localeCompare(right.name)));
  };
  const onCategorySaved = (created) => {
    onCategory(created);
    setParams({ category: created.id });
    setAddingCategory(false);
  };
  const onUploaded = (categoryId) => {
    setParams({ category: categoryId });
    setRevision((value) => value + 1);
    setAddingPhoto(false);
  };

  const categoryNames = new Map(categories.map(({ id, name }) => [id, name]));
  const active = result?.category === category && result.search === search && result.revision === revision ? result : null;

  return (
    <div data-testid="gallery-page">
      <PageHeader title="Gallery">
        <button ref={categoryButton} type="button" onClick={() => setAddingCategory(true)} disabled={loadingCategories || !!categoryError} className="pq-btn-outline">
          <Plus size={16} /> Add category
        </button>
        <button ref={addButton} type="button" onClick={() => setAddingPhoto(true)} disabled={loadingCategories || !!categoryError} className="pq-btn-primary">
          <ImagePlus size={16} /> Add cake photo
        </button>
      </PageHeader>

      <div className="mb-5 grid gap-3 sm:grid-cols-[minmax(11rem,16rem)_minmax(0,24rem)] sm:items-end">
        <div>
          <label htmlFor="gallery-filter" className="pq-label">Category</label>
          <select ref={filterSelect} id="gallery-filter" value={category} onChange={(event) => updateFilter("category", event.target.value)} className="pq-input">
            <option value="">All categories</option>
            {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="gallery-search" className="pq-label">Search by photo title</label>
          <div className="relative">
            <Search aria-hidden="true" size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8C6D62]" />
            <input id="gallery-search" type="search" value={search} maxLength={120}
              onChange={(event) => updateFilter("q", event.target.value)} className="pq-input pl-9" />
          </div>
        </div>
      </div>

      {categoryError && <p role="alert" className="mb-4 text-sm text-[#9E2A2B]">{categoryError}</p>}
      {!active ? (
        <div className="pq-card h-48 animate-pulse" role="status" aria-label="Loading gallery photos" />
      ) : active.error ? (
        <div role="alert" className="pq-card p-4 text-sm text-[#5A483E]">
          <p>{active.error}</p>
          <button type="button" className="pq-btn-outline mt-3" onClick={() => setRevision((value) => value + 1)}>Try again</button>
        </div>
      ) : active.photos.length === 0 ? (
        <EmptyState title={search ? "No matching photos" : "No photos in this view"} />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4" data-testid="gallery-grid">
          {active.photos.map((photo) => {
            const categoryName = categoryNames.get(photo.category_id);
            const caption = photo.title || categoryName || "Gallery";
            return (
              <li key={photo.id} className="pq-card flex min-w-0 flex-col p-2 sm:p-2.5">
                <CakePhoto imageUrl={`/api/gallery/files/${encodeURIComponent(photo.id)}`} orderNumber={photo.id}
                  caption={caption} portrait className="block w-full" />
                <div className="mt-auto flex items-center justify-between gap-1 pt-1">
                  <div className="min-w-0 pl-1 sm:pl-2">
                    {photo.title && <p className="break-words text-sm font-semibold text-[#2B1B17]">{photo.title}</p>}
                    {!category && categoryName && <p className="break-words text-xs text-[#78665E]">{categoryName}</p>}
                  </div>
                  <button type="button" aria-label={`Delete cake photo for ${caption}`} title="Delete photo"
                    className="grid size-11 shrink-0 place-items-center rounded-lg text-[#9E2A2B] hover:bg-[#FBF2F0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#9E2A2B]"
                    onClick={(event) => { deleteButton.current = event.currentTarget; setDeletingPhoto(photo); }}>
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {addingCategory && <AddCategoryDialog onSaved={onCategorySaved} trigger={categoryButton} onClose={() => setAddingCategory(false)} />}
      {addingPhoto && <UploadPhotoDialog categories={categories} selected={category} onCategory={onCategory}
        onUploaded={onUploaded} trigger={addButton} onClose={() => setAddingPhoto(false)} />}
      {deletingPhoto && <DeletePhotoDialog photo={deletingPhoto} onClose={() => setDeletingPhoto(null)}
        onDeleted={() => {
          deleteButton.current = null;
          setDeletingPhoto(null);
          setRevision((value) => value + 1);
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          (deleteButton.current?.isConnected ? deleteButton.current : filterSelect.current)?.focus();
        }} />}
    </div>
  );
}
