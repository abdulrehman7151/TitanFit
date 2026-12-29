import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #181c22 0%, #05070a 100%)",
          border: "6px solid rgba(163,230,53,0.55)",
          color: "#a3e635",
          fontFamily: "sans-serif",
          fontSize: 76,
          fontWeight: 800,
          letterSpacing: -4,
        }}
      >
        TF
      </div>
    ),
    size
  );
}
