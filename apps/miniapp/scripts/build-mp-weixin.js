const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const projectRoot = path.resolve(__dirname, "..");
const uniCli = path.join(projectRoot, "node_modules", ".bin", process.platform === "win32" ? "uni.cmd" : "uni");
const build = spawnSync(uniCli, ["build", "-p", "mp-weixin"], {
  cwd: projectRoot,
  env: { ...process.env, VITE_SHOW_FAMILY_FEATURES: "false" },
  stdio: "inherit",
  shell: process.platform === "win32",
});

if (build.error) throw build.error;
if (build.status !== 0) process.exit(build.status || 1);

const outputRoot = path.join(projectRoot, "dist", "build", "mp-weixin");
const appJsonPath = path.join(outputRoot, "app.json");
if (!fs.existsSync(appJsonPath)) {
  throw new Error(`微信小程序构建产物缺少 ${appJsonPath}`);
}

const appConfig = JSON.parse(fs.readFileSync(appJsonPath, "utf8"));
const familyRoute = (page) => {
  const route = typeof page === "string" ? page : page?.path;
  return typeof route === "string" && route.startsWith("pages/family/");
};
const beforeCount = appConfig.pages?.length || 0;
appConfig.pages = (appConfig.pages || []).filter((page) => !familyRoute(page));
for (const key of ["subPackages", "subpackages"]) {
  if (!Array.isArray(appConfig[key])) continue;
  appConfig[key] = appConfig[key]
    .map((group) => ({ ...group, pages: (group.pages || []).filter((page) => !familyRoute(page)) }))
    .filter((group) => group.pages.length > 0);
}

if (beforeCount === appConfig.pages.length) {
  throw new Error("构建产物中未找到预期的家庭页面路由，已停止处理。");
}

fs.writeFileSync(appJsonPath, `${JSON.stringify(appConfig, null, 2)}\n`);
fs.rmSync(path.join(outputRoot, "pages", "family"), { recursive: true, force: true });
console.log("已从微信小程序构建产物中移除家庭页面与路由。");
