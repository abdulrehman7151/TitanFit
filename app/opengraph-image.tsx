import { ImageResponse } from "next/og";

export const alt = "TitanFit — Gym Management Software";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const features = ["Members", "Fees paid / pending", "Revenue", "Analytics"];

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
          padding: "64px 72px",
          background:
            "linear-gradient(135deg, #181c22 0%, #05070a 58%, #0c1405 100%)",
          color: "#f8fafc",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
            <div
              style={{
                width: 92,
                height: 92,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 24,
                border: "3px solid rgba(163,230,53,0.55)",
                background: "#0b0f14",
                color: "#a3e635",
                fontSize: 42,
                fontWeight: 800,
                letterSpacing: -2,
              }}
            >
              TF
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 44, fontWeight: 800, letterSpacing: -1 }}>
                TitanFit
              </div>
              <div
                style={{
                  fontSize: 21,
                  fontWeight: 700,
                  letterSpacing: 5,
                  color: "#a3e635",
                }}
              >
                GYM MANAGEMENT
              </div>
            </div>
          </div>
          <div
            style={{
              display: "flex",
              padding: "12px 22px",
              borderRadius: 999,
              border: "2px solid rgba(163,230,53,0.45)",
              color: "#d9f99d",
              fontSize: 22,
              fontWeight: 700,
            }}
          >
            For gym owners
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div
            style={{
              fontSize: 76,
              lineHeight: 1.04,
              fontWeight: 800,
              letterSpacing: -2,
              maxWidth: 980,
            }}
          >
            Run your gym. Know every rupee.
          </div>
          <div
            style={{
              fontSize: 30,
              lineHeight: 1.35,
              color: "#cbd5e1",
              maxWidth: 960,
            }}
          >
            Members, fees paid and pending, new registrations, expiry alerts
            and revenue analytics — all in one place.
          </div>
        </div>

        <div style={{ display: "flex", gap: 16 }}>
          {features.map((feature) => (
            <div
              key={feature}
              style={{
                display: "flex",
                padding: "14px 24px",
                borderRadius: 999,
                background: "rgba(163,230,53,0.14)",
                border: "2px solid rgba(163,230,53,0.35)",
                color: "#ecfccb",
                fontSize: 24,
                fontWeight: 700,
              }}
            >
              {feature}
            </div>
          ))}
        </div>
      </div>
    ),
    size
  );
}
