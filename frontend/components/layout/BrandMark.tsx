import Image from "next/image";

export function BrandMark({ className = "h-10 w-10 shrink-0" }: { className?: string }) {
  return <Image src="/fleet-guard.png" alt="" width={40} height={40} className={className} />;
}
