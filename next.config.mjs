const config = {
  ...(process.env.CHAMAN_E2E_DIST_DIR === ".next-e2e" ? { distDir: ".next-e2e" } : {}),
  poweredByHeader: false,
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  serverExternalPackages: ["pdfkit", "twilio"],
  outputFileTracingIncludes: {
    "/api/admin/bookings/*/receipt": ["./public/images/logo/crest.jpeg", "./src/assets/receipt/*.ttf"],
    "/api/bookings/*/receipt": ["./public/images/logo/crest.jpeg", "./src/assets/receipt/*.ttf"],
    "/api/admin/services": ["./public/images/**/*"],
    "/api/admin/services/*": ["./public/images/**/*"],
    "/api/admin/rooms": ["./public/images/**/*"],
    "/api/admin/rooms/*": ["./public/images/**/*"]
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self' https://*.razorpay.com; frame-src https://*.razorpay.com" }
      ]
    }]
  }
}
export default config
