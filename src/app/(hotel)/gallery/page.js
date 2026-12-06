import { GalleryGrid, PageIntro } from "@/components/site"
export const metadata = { title: "Gallery" }
export default function Gallery() {
  return <><PageIntro eyebrow="HOTEL GALLERY" title="The hotel in pictures" /><section aria-label="Hotel photographs" className="shell section"><GalleryGrid all /></section></>
}

