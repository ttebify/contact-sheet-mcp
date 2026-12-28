import { defineConfig } from "vitepress";

const REPO = "https://github.com/ttebify/contact-sheet-mcp";

export default defineConfig({
  title: "Contact Sheet MCP",
  description: "An MCP server that shows your AI agent more stock photos, so it can choose a better one.",
  lang: "en-GB",
  base: "/contact-sheet-mcp/",
  cleanUrls: true,
  head: [["link", { rel: "icon", type: "image/svg+xml", href: "/contact-sheet-mcp/icon.svg" }]],
  themeConfig: {
    logo: "/icon.svg",
    search: { provider: "local" },
    socialLinks: [{ icon: "github", link: REPO }],
    editLink: { pattern: `${REPO}/edit/main/docs/:path`, text: "Edit this page on GitHub" },
    sidebar: [
      {
        text: "Start here",
        items: [
          { text: "Introduction", link: "/" },
          { text: "Install", link: "/install" },
          { text: "Photo sources", link: "/sources" },
        ],
      },
      {
        text: "Using it",
        items: [
          { text: "Tools", link: "/tools" },
          { text: "Licences and credit", link: "/licences" },
          { text: "Privacy and safety", link: "/privacy" },
          { text: "Troubleshooting", link: "/troubleshooting" },
        ],
      },
      { text: "Project", items: [{ text: "Contributing", link: "/contributing" }] },
    ],
  },
});
