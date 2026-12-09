import Image from "next/image";

import { iconUrl } from "@/lib/format";

type Props = { icon: string; alt: string; size: number; className?: string };

/** OpenWeatherMap の天気アイコン。外部の小さな画像なので最適化はしない */
export function WeatherIcon({ icon, alt, size, className }: Props) {
  return (
    <Image
      src={iconUrl(icon)}
      alt={alt}
      width={size}
      height={size}
      unoptimized
      className={className}
    />
  );
}
