import { defineManifest } from "@crxjs/vite-plugin";

export default defineManifest({
  manifest_version: 3,
  name: "WYA Collector",
  description:
    "React 팝업에서 상품 수집 버튼을 눌러 현재 페이지의 콘텐츠를 전달받는 크롬 익스텐션 기본 골격입니다.",
  version: "0.1.0",
  icons: {
    16: "icons/icon-16.png",
    32: "icons/icon-32.png",
    48: "icons/icon-48.png",
    128: "icons/icon-128.png",
  },
  action: {
    default_title: "WYA Collector",
    default_popup: "index.html",
  },
  permissions: ["activeTab", "scripting"],
  host_permissions: ["https://*/*", "http://*/*"],
  background: {
    service_worker: "src/background.ts",
    type: "module",
  },
  content_scripts: [
    {
      matches: ["https://*/*", "http://*/*"],
      run_at: "document_idle",
      js: ["src/content-script.ts"],
    },
  ],
});
