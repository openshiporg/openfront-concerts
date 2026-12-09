/* eslint-disable @next/next/no-img-element */
// A photo staff uploaded on the event or venue. With none there is a plain panel, never a decorative fill.
export function Photo({ src, alt, className = '', priority, quiet }: { src: string | null; alt: string; className?: string; priority?: boolean; quiet?: boolean }) {
  return (
    <div className={`overflow-hidden rounded-2xl bg-black/10 ${className}`}>
      {src ? <img src={src} alt={alt} loading={priority ? 'eager' : 'lazy'} className="size-full object-cover" />
        : quiet ? null : <div className="flex size-full items-center justify-center text-sm text-black/50">No photo yet</div>}
    </div>
  );
}
