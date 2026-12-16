import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CloseRoom — Client Document Portal for Bookkeepers",
    short_name: "CloseRoom",
    description:
      "Client document portal for bookkeeping and tax firms: magic-link uploads, automated reminders, a close-blocking dashboard and an audit log.",
    start_url: "/",
    display: "standalone",
    background_color: "#F7F4EC",
    theme_color: "#1F5A43",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
