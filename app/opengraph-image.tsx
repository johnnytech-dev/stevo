import { ImageResponse } from "next/og";
import { profile } from "@/data/profile";

export const alt = `${profile.name}: ${profile.headline.join(" | ")}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "radial-gradient(ellipse at top, #0e3a4a 0%, #020617 60%)",
          color: "#f8fafc",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 28, color: "#67e8f9", fontFamily: "monospace" }}>
          {`<${profile.initials} />`}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 76, fontWeight: 700, letterSpacing: -2 }}>{profile.name}</div>
          <div style={{ marginTop: 20, fontSize: 34, color: "#a5f3fc" }}>{profile.headline.join("  ·  ")}</div>
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "#94a3b8" }}>{profile.location}</div>
      </div>
    ),
    size,
  );
}
