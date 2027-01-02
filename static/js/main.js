/**
 * SONXIT — AI Workspace Main Bootstrapper
 * Unified macOS-inspired application shell + lazy-loaded AI modules.
 */

import { moduleRegistry } from './moduleRegistry.js';
import { router } from './router.js';
import { globalStore } from '../stores/globalStore.js';
import { workspaceStore } from '../stores/workspaceStore.js';
import { eventBus } from '../stores/eventBus.js';
import { jobTracker } from '../services/jobTracker.js';
import { ToastContainer } from '../components/toast.js';
import { renderTopNav } from '../layouts/topNav.js';
import { renderSidebar } from '../layouts/sidebar.js';
import { renderWorkspaceContainer } from '../layouts/workspace.js';
import { renderInspector } from '../layouts/inspector.js';
import { renderDock } from '../layouts/dock.js';
import { initCommandPalette } from '../components/commandPalette.js';
import { initNotificationCenter } from '../components/notificationCenter.js';
import { initQrFloatingFab } from '../components/qrFloatingFab.js';

import { catalogModule } from '../modules/catalog/catalogModule.js';
import { authStore } from '../stores/authStore.js';
import { paintGpuState, setGpuState } from './gpuSwitch.js';

function lazyModule(meta, load) {
  let real = null;
  let pending = null;
  const stub = {
    ...meta,
    async render(el) {
      if (!real) {
        el.innerHTML = '<div class="lazy-loading"><span class="spinner"></span></div>';
        try {
          real = await (pending ||= load());
        } catch (err) {
          pending = null;
          throw err;
        }
        if (router.currentModule !== stub) return;
      }
      return real.render(el);
    },
    unmount(el) {
      real?.unmount?.(el);
    },
    preload() {
      if (!real && !pending) pending = load().then((m) => (real = m), (err) => { pending = null; throw err; });
      return pending;
    },
  };
  return stub;
}

const chatModule = lazyModule(
  { id: 'chat', name: 'AI Assistant', route: '/chat', icon: '💬', category: 'Workspace', status: 'active',
    description: 'Trò chuyện với ZEROXAI (của buitienthanhdev), quản lý dự án, thư mục tệp và điều phối công cụ' },
  () => import('../modules/chat/chatModule.js').then((m) => m.chatModule));
const studioModule = lazyModule(
  { id: 'studio', name: 'Agent Studio', route: '/agent-studio', icon: '⚡', category: 'Workspace', status: 'active',
    description: 'Môi trường Multi-Agent Hybrid (Visual Canvas · Playwright Browser · Code · Replay)' },
  () => import('../modules/studio/studioModule.js').then((m) => m.studioModule));
const projectsModule = lazyModule(
  { id: 'projects', name: 'Projects', route: '/projects', icon: '🗂️', category: 'Workspace', status: 'active',
    description: 'Quản lý không gian dự án: hội thoại, tệp, đầu việc và công cụ AI liên kết' },
  () => import('../modules/projects/projectsModule.js').then((m) => m.projectsModule));
const filesModule = lazyModule(
  { id: 'files', name: 'Files & Assets', route: '/files', icon: '📁', category: 'Workspace', status: 'active',
    description: 'Quản lý tệp tải lên, tài liệu và tài nguyên tạo bởi AI theo phong cách Finder' },
  () => import('../modules/files/filesModule.js').then((m) => m.filesModule));
const appsModule = lazyModule(
  { id: 'apps', name: 'Applications', route: '/apps', icon: '⊞', category: 'Workspace', status: 'active',
    description: 'Khám phá và mở nhanh toàn bộ ứng dụng AI trong hệ sinh thái ZEROXAI' },
  () => import('../modules/apps/appsModule.js').then((m) => m.appsModule));
const systemStatusModule = lazyModule(
  { id: 'system', name: 'Tình trạng máy', route: '/system-status', icon: '📊', category: 'System', status: 'active',
    description: 'Theo dõi CPU, RAM, GPU, thứ tự module AI đang chạy và model đang chiếm tài nguyên' },
  () => import('../modules/system/systemStatusModule.js').then((m) => m.systemStatusModule));

const whisperModule = lazyModule(
  { id: 'whisper', name: 'Whisper Speech AI', route: '/Whisper', icon: '🎙️', category: 'Speech AI', status: 'active',
    description: 'Bóc băng âm thanh, dịch thuật và xuất phụ đề tự động bằng mô hình OpenAI Whisper GPU.' },
  () => import('../modules/whisper/whisperModule.js').then((m) => m.whisperModule));
const voxcpmModule = lazyModule(
  { id: 'voxcpm', name: 'VoxCPM Voice AI', route: '/VoxCPM', icon: '🔊', category: 'Speech AI', status: 'active',
    description: 'VoxCPM2 (2B) — 30 ngôn ngữ, Voice Design & Cloning, 48kHz WAV. Chạy trực tiếp trong trang.' },
  () => import('../modules/voxcpm/voxcpmModule.js').then((m) => m.voxcpmModule));
const imageModule = lazyModule(
  { id: 'image', name: 'Image Workspace', route: '/Image', icon: '🖼️', category: 'Vision AI', status: 'active',
    description: 'Chỉnh sửa và nâng cấp ảnh bằng AI theo dự án: ảnh nguồn bên trái, kết quả bên phải.' },
  () => import('../modules/image/imageModule.js').then((m) => m.imageModule));
const genreportModule = lazyModule(
  { id: 'genreport', name: 'Báo Cáo Tiến Độ (GenReport)', route: '/genreport', icon: '📄', category: 'Automation AI', status: 'active',
    description: 'Tự động sinh báo cáo tiến độ kỹ thuật chuyên sâu bằng AI local (Ollama) và xuất file Word (.docx) chuẩn doanh nghiệp.' },
  () => import('../modules/genreport/genreportModule.js').then((m) => m.genreportModule));
const legalModule = lazyModule(
  { id: 'legal', name: 'AI Tư vấn pháp luật', route: '/legal', icon: '⚖️', category: 'Legal AI', status: 'active',
    description: 'Hỏi đáp pháp luật bằng AI — trả lời có căn cứ điều luật, thân thiện và đầy đủ.' },
  () => import('../modules/legal/legalModule.js').then((m) => m.legalModule));
const reviewingcvModule = lazyModule(
  { id: 'reviewingcv', name: 'Reviewing CV', route: '/reviewingCV', icon: '📄', category: 'Career AI', status: 'active',
    description: 'Chấm CV theo tin tuyển dụng: điểm phù hợp, ATS, đề xuất sửa từng dòng (bộ quy tắc ai-job-search).' },
  () => import('../modules/reviewingcv/reviewingcvModule.js').then((m) => m.reviewingcvModule));
const accountingModule = lazyModule(
  { id: 'accounting', name: 'Kế toán AI', route: '/accounting', icon: '🧾', category: 'Finance AI', status: 'active',
    description: 'Kéo thả chứng từ, ra lệnh bằng tiếng Việt: AI đọc hoá đơn, sao kê, Excel, đối soát, định khoản đề xuất và xuất báo cáo có kiểm chứng.' },
  () => import('../modules/accounting/accountingModule.js').then((m) => m.accountingModule));
const videoModule = lazyModule(
  { id: 'video', name: 'Video Workspace', route: '/video', icon: '🎬', category: 'Video AI', status: 'active',
    description: 'Tăng độ phân giải, khử nhiễu, phục hồi video nén và nội suy fps bằng REAL-Video-Enhancer trên GPU riêng; có xử lý thử và so sánh trước/sau.' },
  () => import('../modules/video/videoModule.js').then((m) => m.videoModule));
const tradingModule = lazyModule(
  { id: 'trading', name: 'Trading AI', route: '/trading', icon: '📈', category: 'Finance AI', status: 'active',
    description: 'Trợ lý giao dịch với 74 skill của claude-trading-skills: bối cảnh thị trường, sàng lọc cổ phiếu, kế hoạch lệnh, quản trị rủi ro, nhật ký giao dịch — chạy AI local.' },
  () => import('../modules/trading/tradingModule.js').then((m) => m.tradingModule));
const worldviewModule = lazyModule(
  { id: 'worldview', name: '5 phút chuyện thế giới', route: '/5-phut-chuyen-the-gioi', icon: '🌏', category: 'Thinking AI', status: 'active',
    description: 'Có một vấn đề mà chưa có chính kiến? Đọc 5 phút: thế giới 30 ngày qua đang nói gì (Reddit, Hacker News, Polymarket, báo chí) và một góc nhìn nhân sinh quan mới, tiến bộ.' },
  () => import('../modules/worldview/worldviewModule.js').then((m) => m.worldviewModule));
const photoStudioModule = lazyModule(
  { id: 'photo_studio', name: 'Photo Studio', route: '/photo-studio', icon: '📷', category: 'Vision AI', status: 'active',
    description: 'Chỉnh màu ảnh realtime, không phá huỷ ảnh gốc' },
  () => import('../modules/photo_studio/photoStudioModule.js').then((m) => m.photoStudioModule));
const webdesignerModule = lazyModule(
  { id: 'webdesigner', name: 'Web Designer', route: '/web-designer', icon: '🎨', category: 'Design AI', status: 'active',
    description: 'Đưa link một trang web, AI quan sát và dựng lại thành HTML có thể sửa: ảnh chụp, font, màu, tài sản thật, so sánh song song; xuất gói Next.js cho Claude Code.' },
  () => import('../modules/webdesigner/webdesignerModule.js').then((m) => m.webdesignerModule));
const aiHubModule = lazyModule(
  { id: 'ai_hub', name: 'AI & Bot Access (MCP / API)', route: '/ai-hub', icon: '🤖', category: 'AI Protocol', status: 'active',
    description: 'Cổng mở cho AI Agent & Bot mượn toàn bộ công cụ miễn phí 100% qua MCP Server, OpenAPI 3.1, llms.txt và REST API' },
  () => import('../modules/ai_hub/aiHubModule.js').then((m) => m.aiHubModule));
const adminModule = lazyModule(
  { id: 'admin', name: 'Quản trị', route: '/admin', icon: '🛡️', category: 'Platform', status: 'active', hidden: true,
    description: 'Dashboard theo dõi, quản lý tài khoản và quyền truy cập' },
  () => import('../modules/auth/adminModule.js').then((m) => m.adminModule));
const loginModule = lazyModule(
  { id: 'login', name: 'Tài khoản', route: '/login', icon: '👤', category: 'Platform', status: 'active', hidden: true,
    description: 'Đăng nhập quản trị (không bắt buộc)' },
  () => import('../modules/auth/authModule.js').then((m) => m.authModule));

function initShortcutsModal(containerEl) {
  const open = () => {
    containerEl.innerHTML = `
      <div class="mac-cmd-overlay open" id="macShortcutsOverlay" role="dialog" aria-modal="true" aria-label="Phím tắt bàn phím">
        <div class="mac-cmd-box" style="max-width:440px;">
          <div class="mac-notif-head">
            <span>Phím tắt bàn phím</span>
            <button type="button" class="mac-icon-btn" id="closeShortcutsBtn">✕</button>
          </div>
          <div style="padding:14px 16px;display:flex;flex-direction:column;gap:8px;font-size:13px;">
            <div class="mac-insp-kv"><span>Spotlight Command Palette</span><kbd class="mac-dd-kbd">Cmd/Ctrl + K</kbd></div>
            <div class="mac-insp-kv"><span>Ẩn / Hiện Thanh bên (Sidebar)</span><kbd class="mac-dd-kbd">Cmd/Ctrl + \\</kbd></div>
            <div class="mac-insp-kv"><span>Ẩn / Hiện Inspector</span><kbd class="mac-dd-kbd">Cmd/Ctrl + I</kbd></div>
            <div class="mac-insp-kv"><span>Ẩn / Hiện Dock nổi</span><kbd class="mac-dd-kbd">Cmd/Ctrl + Shift + D</kbd></div>
            <div class="mac-insp-kv"><span>Đóng hộp thoại / Menu</span><kbd class="mac-dd-kbd">Esc</kbd></div>
          </div>
        </div>
      </div>`;
    const overlay = containerEl.querySelector('#macShortcutsOverlay');
    const close = () => { containerEl.innerHTML = ''; };
    containerEl.querySelector('#closeShortcutsBtn')?.addEventListener('click', close);
    overlay?.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  };
  eventBus.on('shortcuts:open', open);
}

function bindGlobalKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    const mod = e.metaKey || e.ctrlKey;
    const tag = (e.target?.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || e.target?.isContentEditable;

    if (mod && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      eventBus.emit('spotlight:open');
    } else if (mod && e.key === '\\') {
      e.preventDefault();
      globalStore.toggleSidebar();
    } else if (mod && !e.shiftKey && e.key.toLowerCase() === 'i') {
      e.preventDefault();
      globalStore.toggleInspector();
    } else if (mod && e.shiftKey && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      globalStore.toggleDock();
    } else if (!mod && !typing && e.key === '?') {
      e.preventDefault();
      eventBus.emit('shortcuts:open');
    } else if (e.key === 'Escape') {
      const sm = document.getElementById('shortcutsModalMount');
      if (sm && sm.innerHTML) sm.innerHTML = '';
    }
  });
}

// Mã bản build lấy từ đường dẫn bundle (/v/<mã>/dist/main.js); chạy không qua bundle thì dùng thời điểm tải trang
const BUILD_VER = new URL(import.meta.url).pathname.match(/^\/v\/([^/]+)\//)?.[1] || String(Date.now());

// Hạng mục công cụ: lấy từ modules/categories.json + modules/*/module.json (qua /api/modules).
// Ghi đè nhãn category của công cụ có sẵn và tự gắn công cụ mới (manifest "autoload": true + "frontend").
async function applyManifest() {
  if (authStore.locked()) { // chưa đăng nhập: không đọc được manifest, chỉ mở Screen Translator & QR Screen Snip
    moduleRegistry.register(lazyModule(
      { id: 'screen_translator', name: 'Screen Translator', route: '/screen-translator', icon: '🈯', category: 'Khác', categoryId: 'language', status: 'active',
        description: 'Chọn một vùng màn hình, đọc chữ và dịch.' },
      () => import(/* @vite-ignore */ `/modules/screen_translator/screenTranslatorModule.js?v=${BUILD_VER}`).then((x) => x.screenTranslatorModule)));
    moduleRegistry.register(lazyModule(
      { id: 'qr_scanner', name: 'QR Screen Snip', route: '/qr-scanner', icon: '📷', category: 'Ảnh', categoryId: 'image', status: 'active',
        description: 'Chụp hoặc kéo chọn một vùng màn hình như Snipping Tool để quét mã QR và mở link an toàn.' },
      () => import(/* @vite-ignore */ `/modules/qr_scanner/qrScannerModule.js?v=${BUILD_VER}`).then((x) => x.qrScannerModule)));
    return;
  }
  try {
    const r = await fetch('/api/modules');
    if (!r.ok) return;
    const { categories = [], modules = [] } = await r.json();
    const catName = new Map(categories.map((c) => [c.id, c.name]));
    moduleRegistry.categories = categories;
    for (const m of modules) {
      const label = catName.get(m.category) || 'Khác';
      const existing = moduleRegistry.getModuleById(m.id);
      if (existing) { existing.category = label; existing.categoryId = m.category; continue; }
      if (!m.autoload || !m.frontend?.path) continue;
      const mod = lazyModule(
        { id: m.id, name: m.name, route: m.route, icon: m.icon || '🧩', category: label, categoryId: m.category,
          status: 'active', description: m.description || '' },
        // ?v=<mã bản build> để trình duyệt không dùng bản cũ đã cache sau mỗi lần deploy
        () => import(/* @vite-ignore */ `${m.frontend.path}?v=${BUILD_VER}`).then((x) => x[m.frontend.export]));
      moduleRegistry.register(mod);
    }
  } catch (e) {
    console.warn('[modules] không đọc được manifest:', e);
  }
}

// Thông báo phía máy chủ: lịch tự động chạy xong, câu trả lời chạy nền xong lúc người dùng đã đóng trang.
const SRV_NOTIF_KEY = 'sonxit_srv_notif_since';

async function pollServerNotifications() {
  try {
    const since = localStorage.getItem(SRV_NOTIF_KEY);
    const d = await (await fetch(`/api/workspace/notifications?since=${since || '9000000000000000'}`)).json();
    if (!since) { // lần đầu: chỉ lấy mốc giờ máy chủ, không dội thông báo cũ
      localStorage.setItem(SRV_NOTIF_KEY, String(d.now || Date.now()));
      return;
    }
    const items = (d.notifications || []).slice().reverse(); // cũ trước, để cái mới nhất nằm trên cùng chuông
    if (!items.length) return;
    items.forEach((n) => globalStore.addNotification({
      title: n.title, body: n.body, type: n.kind === 'error' ? 'error' : 'success',
      route: n.conv_id ? '/chat' : null, conv: n.conv_id || null,
    }));
    localStorage.setItem(SRV_NOTIF_KEY, String(Math.max(...items.map((n) => n.created_at || 0))));
    eventBus.emit('toast:show', { message: items.length > 1 ? `${items.length} thông báo mới từ ZEROXAI` : items[0].title, type: 'info' });
    workspaceStore.refreshConversations();
  } catch { /* thử lại ở lần sau */ }
}

function startServerNotificationPoll() {
  pollServerNotifications();
  setInterval(() => { if (!document.hidden) pollServerNotifications(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pollServerNotifications(); });
}

async function boot() {
  console.log('[SONXIT] Booting macOS-inspired AI Workspace...');

  new ToastContainer();

  // Core workspace surfaces
  moduleRegistry.register(catalogModule);
  moduleRegistry.register(chatModule);
  moduleRegistry.register(studioModule);
  moduleRegistry.register(projectsModule);
  moduleRegistry.register(filesModule);
  moduleRegistry.register(appsModule);
  moduleRegistry.register(systemStatusModule);

  // Specialized AI tools
  moduleRegistry.register(whisperModule);
  moduleRegistry.register(voxcpmModule);
  moduleRegistry.register(imageModule);
  moduleRegistry.register(photoStudioModule);
  moduleRegistry.register(genreportModule);
  moduleRegistry.register(legalModule);
  moduleRegistry.register(reviewingcvModule);
  moduleRegistry.register(aiHubModule);
  moduleRegistry.register(adminModule);
  moduleRegistry.register(loginModule);
  window.moduleRegistry = moduleRegistry;

  await authStore.refresh();

  if (authStore.features.accounting) moduleRegistry.register(accountingModule);
  if (authStore.features.video) moduleRegistry.register(videoModule);
  if (authStore.features.trading) moduleRegistry.register(tradingModule);
  if (authStore.features.worldview) moduleRegistry.register(worldviewModule);
  if (authStore.features.webdesigner) moduleRegistry.register(webdesignerModule);
  paintGpuState();

  await applyManifest();

  // Non-blocking background workspace load so shell + Home paint immediately (0 delay)
  workspaceStore.loadAll().catch(() => {});
  eventBus.on('auth:changed', () => workspaceStore.loadAll().catch(() => {}));

  // Render unified macOS Application Shell
  const topNavMount = document.getElementById('topNavMount');
  const sidebarMount = document.getElementById('sidebarMount');
  const workspaceMount = document.getElementById('workspaceMount');
  const inspectorMount = document.getElementById('inspectorMount');
  const dockMount = document.getElementById('dockMount');
  const cmdMount = document.getElementById('commandPaletteMount');
  const notifMount = document.getElementById('notifCenterMount');
  const shortcutsMount = document.getElementById('shortcutsModalMount');

  if (topNavMount) renderTopNav(topNavMount);
  if (sidebarMount) renderSidebar(sidebarMount);
  if (workspaceMount) renderWorkspaceContainer(workspaceMount);
  if (inspectorMount) renderInspector(inspectorMount);
  if (dockMount) renderDock(dockMount);
  if (cmdMount) initCommandPalette(cmdMount);
  if (notifMount) initNotificationCenter(notifMount);
  startServerNotificationPoll();
  if (shortcutsMount) initShortcutsModal(shortcutsMount);
  initQrFloatingFab();

  bindGlobalKeyboardShortcuts();

  const viewport = document.getElementById('workspaceContent');
  if (viewport) router.init(viewport);

  window.addEventListener('monali:job_completed', (e) => {
    const job = e.detail;
    globalStore.addNotification({
      title: `${job.title} đã hoàn thành`,
      body: 'Nhấn để mở kết quả tác vụ.',
      type: 'success',
      route: job.route,
    });
    eventBus.emit('toast:show', {
      message: `${job.title} đã hoàn thành! Nhấn để xem kết quả.`,
      type: 'success',
      duration: 8000,
      onClick: () => router.navigate(job.route),
    });
  });

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }

  async function checkHealth() {
    try {
      const r = await fetch('/api/health');
      if (r.ok) {
        const h = await r.json();
        setGpuState(h.gpu);
        globalStore.setSystemHealth(h);
      }
    } catch {
      globalStore.setSystemHealth({ status: 'connecting', device: 'CPU' });
    }
  }
  checkHealth();
  eventBus.on('gpu:changed', checkHealth);
  setInterval(() => { if (!document.hidden) checkHealth(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkHealth(); });

  // Poll /api/system/monitor every 8s globally (0ms fetch hook handles instant active dots)
  async function pollMonitor() {
    try {
      const r = await fetch('/api/system/monitor');
      if (r.ok) globalStore.setSystemMonitor(await r.json());
    } catch { /* ignore */ }
  }
  setTimeout(pollMonitor, 1200);
  setInterval(() => { if (!document.hidden) pollMonitor(); }, 8000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pollMonitor(); });

  const warm = (e) => {
    const a = e.target.closest?.('a[href], [data-route], [data-dock-route]');
    const path = a && (a.getAttribute('data-route') || a.getAttribute('data-dock-route') || a.getAttribute('href'));
    if (path && path.startsWith('/')) moduleRegistry.getModuleByRoute(path)?.preload?.().catch(() => {});
  };
  document.addEventListener('pointerover', warm, { passive: true });
  document.addEventListener('touchstart', warm, { passive: true });

  console.log('[SONXIT] Workspace ready.');
}

document.addEventListener('DOMContentLoaded', boot);
