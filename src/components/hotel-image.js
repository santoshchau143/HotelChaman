"use client"
import Image from "next/image"
import { ImageOff } from "lucide-react"
import { useState } from "react"

export function HotelImage({ src, alt, fill, width, height, ...props }) {
  const [failedSource, setFailedSource] = useState(null)
  if (!src || failedSource === src) {
    return <span className={fill ? "image-fallback fill" : "image-fallback fixed"}
      style={fill ? undefined : { width, height }} role={alt ? "img" : undefined}
      aria-label={alt ? "Photo unavailable: " + alt : undefined} aria-hidden={alt ? undefined : true}>
      <ImageOff aria-hidden="true" size={fill ? 25 : 19} />{fill && <span>Photo unavailable</span>}
    </span>
  }
  return <Image src={src} alt={alt} fill={fill} width={width} height={height} {...props}
    onError={() => setFailedSource(src)} />
}
