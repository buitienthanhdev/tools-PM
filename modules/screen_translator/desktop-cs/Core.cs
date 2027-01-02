using System.Drawing.Drawing2D;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Win32;

namespace Zeroxai.ScreenTranslator;

/// <summary>Gọi Win32 cần cho nút nổi, phím tắt, ngữ cảnh cửa sổ và bo góc DWM.</summary>
static class Native
{
    [DllImport("user32.dll")] public static extern bool RegisterHotKey(IntPtr h, int id, uint mod, uint vk);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] public static extern IntPtr GetTopWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr h, uint cmd);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int attr, ref int v, int size);
    [DllImport("user32.dll")] static extern bool UpdateLayeredWindow(IntPtr h, IntPtr hdcDst, ref POINT pDst, ref SIZE size,
        IntPtr hdcSrc, ref POINT pSrc, int key, ref BLEND b, int flags);
    [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr hdc);
    [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr hdc, IntPtr o);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr o);
    [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr hdc);
    [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr h);
    [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr h, IntPtr dc);

    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
    [StructLayout(LayoutKind.Sequential)] struct POINT { public int X, Y; }
    [StructLayout(LayoutKind.Sequential)] struct SIZE { public int W, H; }
    [StructLayout(LayoutKind.Sequential, Pack = 1)] struct BLEND { public byte Op, Flags, Alpha, Format; }

    /// <summary>Bo góc kiểu Windows 11 cho cửa sổ không viền (Windows 10 bỏ qua, vẫn vuông).</summary>
    public static void RoundCorners(IntPtr h, bool small = false)
    {
        int pref = small ? 3 : 2; // DWMWCP_ROUNDSMALL / ROUND
        try { DwmSetWindowAttribute(h, 33, ref pref, 4); } catch { }
    }

    /// <summary>Vẽ bitmap 32-bit có kênh alpha lên cửa sổ WS_EX_LAYERED (khử răng cưa, bóng mờ thật).</summary>
    public static void SetLayeredBitmap(Form f, Bitmap bmp)
    {
        IntPtr screen = GetDC(IntPtr.Zero), mem = CreateCompatibleDC(screen), hb = bmp.GetHbitmap(Color.FromArgb(0)), old = SelectObject(mem, hb);
        var size = new SIZE { W = bmp.Width, H = bmp.Height };
        var src = new POINT();
        var dst = new POINT { X = f.Left, Y = f.Top };
        var blend = new BLEND { Op = 0, Flags = 0, Alpha = 255, Format = 1 };
        UpdateLayeredWindow(f.Handle, screen, ref dst, ref size, mem, ref src, 0, ref blend, 2);
        SelectObject(mem, old); DeleteObject(hb); DeleteDC(mem); ReleaseDC(IntPtr.Zero, screen);
    }

    [DllImport("user32.dll")] public static extern bool ReleaseCapture();
    [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, int msg, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromPoint(POINT p, uint flags);
    [DllImport("shcore.dll")] static extern int GetDpiForMonitor(IntPtr mon, int type, out uint x, out uint y);

    /// <summary>Hệ số DPI (1.0 = 96) của màn hình chứa điểm (x, y) — mỗi màn hình có thể khác nhau.</summary>
    public static float ScaleAt(int x, int y)
    {
        try { GetDpiForMonitor(MonitorFromPoint(new POINT { X = x, Y = y }, 2), 0, out uint dx, out _); return dx / 96f; }
        catch { return 1f; }
    }

    /// <summary>Kéo cửa sổ không viền bằng chuột như kéo thanh tiêu đề.</summary>
    public static void DragMove(Form f) { ReleaseCapture(); SendMessage(f.Handle, 0xA1, (IntPtr)2, IntPtr.Zero); }

    public record Ctx(long H, string Title, uint Pid);

    static Ctx Of(IntPtr h)
    {
        var sb = new StringBuilder(512);
        GetWindowText(h, sb, 512);
        GetWindowThreadProcessId(h, out uint pid);
        return new Ctx(h.ToInt64(), sb.ToString(), pid);
    }

    static bool Mine(IntPtr h) { GetWindowThreadProcessId(h, out uint pid); return pid == Environment.ProcessId; }

    /// <summary>Cửa sổ đang dùng (không tính cửa sổ của app này).</summary>
    public static Ctx Foreground()
    {
        var h = GetForegroundWindow();
        return h == IntPtr.Zero || Mine(h) ? null : Of(h);
    }

    /// <summary>Cửa sổ cấp cao nhất (không phải của app này) đang hiện ở điểm (x, y) theo thứ tự chồng lớp.</summary>
    public static Ctx WindowAt(int x, int y)
    {
        for (var h = GetTopWindow(IntPtr.Zero); h != IntPtr.Zero; h = GetWindow(h, 2))
        {
            if (Mine(h) || !IsWindowVisible(h) || IsIconic(h) || !GetWindowRect(h, out var r)) continue;
            if (x < r.Left || x >= r.Right || y < r.Top || y >= r.Bottom || r.Right - r.Left <= 1) continue;
            if ((GetWindowLong(h, -20) & 0x20) != 0) continue; // lớp phủ xuyên chuột của app khác
            return Of(h);
        }
        return null;
    }

    public static string Title(long h) => Of(new IntPtr(h)).Title;
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);

    /// <summary>Đưa lại lên đầu nhóm "luôn trên cùng" (cửa sổ topmost khác có thể đã chen lên), không lấy focus, không dời.</summary>
    public static void KeepOnTop(params Form[] forms)
    {
        foreach (var f in forms)
            if (f != null && !f.IsDisposed && f.IsHandleCreated && f.Visible)
                SetWindowPos(f.Handle, (IntPtr)(-1), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010); // HWND_TOPMOST; NOSIZE|NOMOVE|NOACTIVATE
    }

    public static bool Alive(long h) { var p = new IntPtr(h); return IsWindow(p) && IsWindowVisible(p) && !IsIconic(p); }
}

/// <summary>Màu, phông và hình vẽ dùng chung để mọi bề mặt trông cùng một hệ.</summary>
static class Theme
{
    public static readonly Color Ink = Color.FromArgb(17, 24, 39), Ink2 = Color.FromArgb(31, 41, 55), Muted = Color.FromArgb(107, 114, 128),
        Line = Color.FromArgb(229, 231, 235), Soft = Color.FromArgb(243, 244, 246), Bg = Color.White, Accent = Color.FromArgb(37, 99, 235),
        Ok = Color.FromArgb(4, 120, 87), Warn = Color.FromArgb(146, 64, 14), WarnBg = Color.FromArgb(254, 243, 199), Err = Color.FromArgb(185, 28, 28);
    public static readonly string UiFont = FontFamily.Families.Any(f => f.Name == "Segoe UI Variable Text") ? "Segoe UI Variable Text" : "Segoe UI";
    public static Font F(float size, FontStyle st = FontStyle.Regular) => new(UiFont, size, st, GraphicsUnit.Point);
    /// <summary>Phông theo điểm (pt) nhân đúng DPI của màn hình đang vẽ (đơn vị pixel, không phụ thuộc DPI hệ thống).</summary>
    public static Font Px(float pt, float scale, FontStyle st = FontStyle.Regular) => new(UiFont, pt * 96f / 72f * scale, st, GraphicsUnit.Pixel);

    public static GraphicsPath Round(RectangleF r, float rad)
    {
        var p = new GraphicsPath();
        float d = rad * 2;
        p.AddArc(r.X, r.Y, d, d, 180, 90); p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
        p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90); p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
        p.CloseFigure();
        return p;
    }
}

/// <summary>Trạng thái lưu giữa các lần mở (cùng tệp với bản Python cũ).</summary>
class AppState
{
    static readonly string PathJson = System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "ZEROXAI", "screen_translator_desktop.json");
    public string Target = "vi";
    public int[] Fab;
    public double OverlayAlpha = 1.0;
    public string Mode = "overlay";
    public bool Side = true; // box văn bản bên phải ảnh dịch

    public static AppState Load()
    {
        var s = new AppState();
        try
        {
            var j = JsonNode.Parse(File.ReadAllText(PathJson));
            s.Target = (string)j["target"] ?? "vi";
            if (j["fab"] is JsonArray a && a.Count == 2) s.Fab = new[] { (int)Fmt.D(a[0]), (int)Fmt.D(a[1]) };
            s.OverlayAlpha = Fmt.D(j["overlay_alpha"], 1.0);
            if (j["side"] is JsonValue sv && sv.TryGetValue<bool>(out var side)) s.Side = side;
            if ((bool?)j["lens"] == true && j["mode"] != null) s.Mode = (string)j["mode"];
        }
        catch { }
        return s;
    }

    public void Save()
    {
        try
        {
            Directory.CreateDirectory(System.IO.Path.GetDirectoryName(PathJson));
            var j = new JsonObject { ["target"] = Target, ["overlay_alpha"] = OverlayAlpha, ["mode"] = Mode, ["lens"] = true, ["side"] = Side };
            if (Fab != null) j["fab"] = new JsonArray(Fab[0], Fab[1]);
            File.WriteAllText(PathJson, j.ToJsonString());
        }
        catch { }
    }
}

/// <summary>Phiên đăng nhập ZEROXAI: chỉ giữ cookie phiên (không giữ mật khẩu), mã hoá DPAPI theo tài khoản Windows, gắn với một máy chủ.</summary>
class Login
{
    static readonly string PathBin = System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "ZEROXAI", "screen_translator.login");
    readonly string server;
    DateTime saved;
    public string Cookie { get; private set; }

    public Login(string server)
    {
        this.server = server;
        try
        {
            var p = Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(PathBin), null, DataProtectionScope.CurrentUser)).Split('\n');
            if (p.Length == 2 && p[0] == server) Cookie = p[1];
        }
        catch { }
    }

    /// <summary>Máy chủ gia hạn phiên ở mỗi phản hồi: dùng ngay bản mới, ghi xuống đĩa tối đa mỗi giờ một lần.</summary>
    public void Take(HttpResponseMessage r, bool force = false)
    {
        if (!r.Headers.TryGetValues("Set-Cookie", out var all)) return;
        var c = all.Select(x => x.Split(';')[0]).FirstOrDefault(x => x.StartsWith("session=") && x.Length > 8);
        if (c == null || !force && Cookie == null) return;
        Cookie = c;
        if (!force && DateTime.UtcNow - saved < TimeSpan.FromHours(1)) return;
        saved = DateTime.UtcNow;
        try
        {
            Directory.CreateDirectory(System.IO.Path.GetDirectoryName(PathBin));
            File.WriteAllBytes(PathBin, ProtectedData.Protect(Encoding.UTF8.GetBytes(server + "\n" + c), null, DataProtectionScope.CurrentUser));
        }
        catch { }
    }

    public void Clear() { Cookie = null; try { File.Delete(PathBin); } catch { } }
}

class ApiError : Exception { public string Code; public ApiError(string m, string code = null) : base(m) { Code = code; } }

/// <summary>Máy khách API Screen Translator của ZEROXAI: ghép nối lấy token, gửi ảnh, theo dõi job.</summary>
class Api
{
    public static readonly Dictionary<string, string> Langs = new()
    {
        ["vi"] = "Tiếng Việt", ["en"] = "English", ["zh"] = "中文", ["ja"] = "日本語", ["ko"] = "한국어",
        ["fr"] = "Français", ["de"] = "Deutsch", ["es"] = "Español", ["th"] = "ไทย",
        ["id"] = "Bahasa Indonesia", ["pt"] = "Português", ["it"] = "Italiano", ["ru"] = "Русский",
        ["ar"] = "العربية", ["hi"] = "हिन्दी", ["lo"] = "ລາວ", ["km"] = "ខ្មែរ",
    };
    public static readonly Dictionary<string, string> Stages = new()
    {
        ["CREATED"] = "Đang chuẩn bị…", ["PREPROCESSING"] = "Đang xử lý ảnh…", ["OCR_PROCESSING"] = "Đang đọc chữ…",
        ["LANGUAGE_DETECTION"] = "Đang nhận diện ngôn ngữ…", ["TRANSLATING"] = "AI đang dịch…",
        ["RESULT_MAPPING"] = "Đang ghép kết quả…", ["RENDERING"] = "Đang dựng ảnh dịch…",
    };
    public readonly string Base;
    readonly HttpClient http;
    readonly Login login;
    string token;
    public bool SignedIn => login.Cookie != null;

    public Api()
    {
        // Cookie tự gắn tay: phiên có cờ Secure nên CookieContainer không gửi qua http://127.0.0.1
        http = new HttpClient(new HttpClientHandler { UseProxy = false, UseCookies = false, AllowAutoRedirect = false }) { Timeout = TimeSpan.FromSeconds(40) };
        Base = PickBase();
        login = new Login(Base);
    }

    async Task<HttpResponseMessage> Send(HttpRequestMessage req, CancellationToken ct = default)
    {
        if (login.Cookie is { } c) req.Headers.Add("Cookie", c);
        var res = await http.SendAsync(req, ct);
        if (res.IsSuccessStatusCode) login.Take(res);
        return res;
    }

    /// <summary>Đăng nhập một lần; ném ApiError (sai mật khẩu, bị khoá tạm, không phải admin, mất mạng).</summary>
    public async Task SignIn(string name, string password)
    {
        try
        {
            var body = new StringContent(new JsonObject { ["email"] = name, ["password"] = password }.ToJsonString(), Encoding.UTF8, "application/json");
            var res = await http.PostAsync($"{Base}/api/auth/login", body);
            JsonNode d;
            try { d = JsonNode.Parse(await res.Content.ReadAsStringAsync()); } catch (JsonException) { d = null; }
            if (!res.IsSuccessStatusCode) throw new ApiError((string)d?["error"] ?? $"HTTP {(int)res.StatusCode}", (string)d?["code"]);
            if ((string)d?["user"]?["role"] != "admin") throw new ApiError("Tài khoản này không phải admin nên không dùng được dịch vụ.", "not_admin");
            token = null;
            login.Take(res, true);
        }
        catch (HttpRequestException) { throw new ApiError($"Không kết nối được ZEROXAI ({new Uri(Base).Host}). Kiểm tra mạng rồi thử lại.", "offline"); }
        catch (TaskCanceledException) { throw new ApiError("ZEROXAI phản hồi quá chậm, thử lại sau.", "offline"); }
    }

    public void SignOut() { login.Clear(); token = null; }

    string PickBase()
    {
        var env = Environment.GetEnvironmentVariable("ZX_ST_API");
        if (!string.IsNullOrEmpty(env)) return env.TrimEnd('/');
        try
        {   // Máy chủ ZEROXAI trên chính máy này thì dùng thẳng (nhanh, không qua Internet)
            using var cts = new CancellationTokenSource(1200);
            var r = http.GetAsync("http://127.0.0.1:5000/api/screen-translator/health", cts.Token).Result;
            if (r.IsSuccessStatusCode || (int)r.StatusCode == 401) return "http://127.0.0.1:5000";
        }
        catch { }
        return "https://sonxit.io.vn";
    }

    string Url(string p) => $"{Base}/api/screen-translator{p}";

    async Task<JsonNode> Call(HttpMethod m, string path, HttpContent body = null, bool retry = true, CancellationToken ct = default)
    {
        HttpResponseMessage res;
        try
        {
            if (token == null)
            {
                JsonNode p;
                try { p = JsonNode.Parse(await (await Send(new HttpRequestMessage(HttpMethod.Post, Url("/pair")), ct)).Content.ReadAsStringAsync(ct)); }
                catch (JsonException) { throw new ApiError("ZEROXAI trả lời không hợp lệ khi ghép nối, thử lại sau.", "bad_reply"); }
                token = (string)p?["token"] ?? throw new ApiError((string)p?["error"] ?? "Không ghép nối được ZEROXAI", (string)p?["code"]);
            }
            var req = new HttpRequestMessage(m, Url(path)) { Content = body };
            req.Headers.Add("X-ST-Token", token);
            res = await Send(req, ct);
        }
        catch (HttpRequestException) { throw new ApiError($"Không kết nối được ZEROXAI ({new Uri(Base).Host}). Kiểm tra mạng rồi thử lại.", "offline"); }
        // HttpClient hết giờ cũng ném TaskCanceledException: phải báo lỗi, không coi là người dùng huỷ
        catch (TaskCanceledException) when (!ct.IsCancellationRequested) { throw new ApiError("ZEROXAI phản hồi quá chậm, thử lại sau.", "offline"); }
        if ((int)res.StatusCode == 401 && retry) { token = null; return await Call(m, path, body, false, ct); }
        JsonNode d;
        try { d = JsonNode.Parse(await res.Content.ReadAsStringAsync(ct)); } catch { d = new JsonObject(); }
        if (!res.IsSuccessStatusCode || (bool?)d["ok"] == false)
            throw new ApiError((string)d["error"] ?? $"HTTP {(int)res.StatusCode}", (string)d["code"]);
        return d;
    }

    public void Warm() => _ = Task.Run(async () => { try { await Call(HttpMethod.Post, "/warm"); } catch { } });

    /// <summary>Dịch nhanh văn bản thuần (Ctrl+Alt+C dịch clipboard, không cần OCR).</summary>
    public async Task<JsonNode> TranslateText(string text, string target, CancellationToken ct)
    {
        var payload = new JsonObject { ["text"] = text, ["target"] = target };
        using var body = new StringContent(payload.ToJsonString(), Encoding.UTF8, "application/json");
        var d = await Call(HttpMethod.Post, "/translate-text", body, ct: ct);
        return new JsonObject
        {
            ["sourceLanguage"] = d["sourceLanguage"]?.DeepClone(),
            ["targetLanguage"] = d["targetLanguage"]?.DeepClone(),
            ["paragraphs"] = d["paragraphs"]?.DeepClone() ?? new JsonArray(),
            ["warnings"] = new JsonArray(),
            ["qrCodes"] = new JsonArray(),
            ["processingMetrics"] = new JsonObject { ["totalMs"] = d["ms"]?.DeepClone() ?? 0 }
        };
    }

    /// <summary>Gửi ảnh vùng chọn, báo từng giai đoạn thật của máy chủ, trả kết quả (JSON).</summary>
    public async Task<JsonNode> Translate(byte[] png, string target, Action<string> onState, CancellationToken ct)
    {
        var form = new MultipartFormDataContent();
        var img = new ByteArrayContent(png);
        img.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        form.Add(img, "image", "region.png");
        form.Add(new StringContent(target), "target");
        var job = (await Call(HttpMethod.Post, "/jobs", form, ct: ct))["job"];
        var id = (string)job["id"];
        var start = DateTime.UtcNow;
        int fails = 0;
        while ((DateTime.UtcNow - start).TotalSeconds < 200)
        {
            try { await Task.Delay(450, ct); }
            catch (OperationCanceledException) { try { await Call(HttpMethod.Post, $"/jobs/{id}/cancel"); } catch { } throw; }
            JsonNode j;
            try { j = (await Call(HttpMethod.Get, $"/jobs/{id}", ct: ct))["job"]; fails = 0; }
            catch (ApiError e) when (e.Code == "offline" && ++fails <= 4) { continue; } // mạng chập chờn: job vẫn chạy trên máy chủ
            var st = (string)j["state"];
            onState(st);
            if (st == "COMPLETED") return j["result"];
            if (st is "FAILED" or "CANCELLED" or "TIMEOUT") throw new ApiError((string)j["error"] ?? st, (string)j["code"] ?? st.ToLower());
        }
        throw new ApiError("Quá thời gian chờ kết quả.", "timeout");
    }
}

/// <summary>Giao thức zeroxai-st:// để nút "Bật nút nổi" trên web mở được app.</summary>
static class Protocol
{
    public static void Register()
    {
        try
        {
            var exe = Environment.ProcessPath;
            using var k = Registry.CurrentUser.CreateSubKey(@"Software\Classes\zeroxai-st");
            k.SetValue("", "URL:ZEROXAI Screen Translator");
            k.SetValue("URL Protocol", "");
            using var c = k.CreateSubKey(@"shell\open\command");
            c.SetValue("", $"\"{exe}\" \"%1\"");
        }
        catch { }
    }
}

/// <summary>Clipboard nhiều định dạng trong một lần chép: chữ Unicode + HTML (Word/Docs giữ định dạng) + ảnh.</summary>
static class Clip
{
    public static void Set(string text, string html, byte[] png)
    {
        var d = new DataObject();
        d.SetData(DataFormats.UnicodeText, text);
        if (!string.IsNullOrEmpty(html)) d.SetData("HTML Format", new MemoryStream(CfHtml(html)));
        if (png != null)
        {
            d.SetImage(new Bitmap(new MemoryStream(png))); // GDI+ cần luồng còn sống suốt đời Bitmap
            d.SetData("PNG", new MemoryStream(png));
        }
        for (int i = 0; i < 10; i++)
        {
            try { Clipboard.SetDataObject(d, true); return; }
            catch (ExternalException) { Thread.Sleep(50); }
        }
        throw new ApiError("Clipboard đang bận, thử lại.");
    }

    /// <summary>Khung CF_HTML với offset tính theo byte UTF-8 (không phải số ký tự).</summary>
    public static byte[] CfHtml(string fragment)
    {
        const string head = "Version:0.9\r\nStartHTML:{0:D10}\r\nEndHTML:{1:D10}\r\nStartFragment:{2:D10}\r\nEndFragment:{3:D10}\r\n";
        var pre = Encoding.UTF8.GetBytes("<html><body><!--StartFragment-->");
        var frag = Encoding.UTF8.GetBytes(fragment);
        var post = Encoding.UTF8.GetBytes("<!--EndFragment--></body></html>");
        int n = Encoding.ASCII.GetByteCount(string.Format(head, 0, 0, 0, 0));
        var h = Encoding.ASCII.GetBytes(string.Format(head, n, n + pre.Length + frag.Length + post.Length, n + pre.Length, n + pre.Length + frag.Length));
        return h.Concat(pre).Concat(frag).Concat(post).ToArray();
    }
}
