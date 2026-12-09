import Image from "next/image";
import { profile } from "@/data/profile";

/** Profile photo when `profile.avatar` is set, otherwise an initials monogram. */
export function Avatar({ size = 112 }: { size?: number }) {
  if (profile.avatar) {
    return (
      <Image
        src={profile.avatar}
        alt={`Portrait of ${profile.name}`}
        width={size}
        height={size}
        className="rounded-2xl border border-slate-700 object-cover"
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={`${profile.name} monogram`}
      style={{ width: size, height: size }}
      className="grid place-items-center rounded-2xl border border-cyan-400/30 bg-gradient-to-br from-cyan-400/20 via-slate-900 to-emerald-400/20 font-mono text-2xl font-semibold text-cyan-100 shadow-[0_0_40px_-10px] shadow-cyan-400/40"
    >
      {profile.initials}
    </div>
  );
}
