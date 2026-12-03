import Image from "next/image";
import Link from "next/link";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`inline-flex items-center gap-2 ${className}`}>
      <Image src="/logo.png" alt="" width={72} height={72} className="h-9 w-9 rounded-[10px] object-contain" priority unoptimized />
      <Image
        src="/logo-wordmark.png"
        alt="TrackKaro"
        width={886}
        height={161}
        className="h-[20px] w-auto object-contain dark:hidden"
        priority
        unoptimized
      />
      <Image
        src="/logo-wordmark-light.png"
        alt="TrackKaro"
        width={886}
        height={161}
        className="hidden h-[20px] w-auto object-contain dark:block"
        priority
        unoptimized
      />
    </Link>
  );
}
