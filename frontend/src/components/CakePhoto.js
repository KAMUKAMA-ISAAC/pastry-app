import { Maximize2 } from "lucide-react";
import { fileUrl } from "../lib/api";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "./ui/dialog";

export default function CakePhoto({ path, imageUrl, orderNumber, caption = orderNumber, portrait = false, className = "" }) {
  const frame = `relative ${portrait ? "aspect-[4/5]" : "aspect-square"} shrink-0 overflow-hidden rounded-xl border border-[#E9DED5] bg-[#F5EFEA] ${className}`;
  const src = imageUrl || fileUrl(path);
  if (!src) {
    return <div aria-hidden="true" className={`${frame} grid place-items-center font-serif text-lg text-[#8C6D62]`}>PQ</div>;
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={`View cake photo for ${caption}`}
          data-testid={`cake-photo-${orderNumber}`}
          className={`${frame} group/photo focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6D62]`}
        >
          <img src={src} alt="" decoding="async" loading="lazy" className="h-full w-full object-cover" />
          <span aria-hidden="true" className="absolute bottom-1 right-1 rounded bg-[#2B1B17]/80 p-1 text-white opacity-0 transition-opacity group-hover/photo:opacity-100 group-focus-visible/photo:opacity-100">
            <Maximize2 size={10} />
          </span>
        </button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="w-[min(94vw,48rem)] max-w-none gap-3 rounded-xl border-[#E9DED5] bg-[#FAF8F5] p-3 sm:p-4">
        <DialogTitle className="pr-10 font-serif text-xl text-[#2B1B17]">Cake photo · {caption}</DialogTitle>
        <img src={src} alt={`Cake design for ${caption}`} className="max-h-[75dvh] w-full rounded-lg bg-[#F5EFEA] object-contain" />
      </DialogContent>
    </Dialog>
  );
}
