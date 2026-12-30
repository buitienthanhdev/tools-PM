using System.Drawing.Imaging;
using System.Net;
using System.Text;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Zeroxai.ScreenTranslator;

/// <summary>Đọc kết quả JSON của máy chủ: đoạn văn → các mảnh chữ có đậm/nghiêng/gạch chân, HTML cho clipboard, ảnh dịch.</summary>
static class Fmt
{
    static readonly Regex Tag = new(@"<(/?)([biu])>");
    public static readonly Dictionary<string, string> Family = new() { ["serif"] = "Times New Roman", ["sans"] = "Arial" };
    static readonly Dictionary<string, string> CssFamily = new()
    {
        ["serif"] = "'Times New Roman',Times,serif", ["sans"] = "Arial,'Segoe UI',Helvetica,sans-serif",
    };

    public static double D(JsonNode n, double def = 0)
    {
        try { return n == null ? def : n.GetValue<double>(); } catch { return def; }
    }
    public static bool B(JsonNode n) => n is JsonValue v && v.TryGetValue<bool>(out var b) && b;
    public static string S(JsonNode n) => n is JsonValue v && v.TryGetValue<string>(out var s) ? s : null;

    public static IEnumerable<JsonNode> Paras(JsonNode res) => (res?["paragraphs"] as JsonArray)?.Where(p => p != null) ?? Enumerable.Empty<JsonNode>();

    /// <summary>Đoạn → [(chữ, các thẻ đang bật "b","i","u")] theo định dạng gốc (thẻ trong bản dịch hoặc trong chữ gốc).</summary>
    public static List<(string Text, string On)> Runs(JsonNode p, bool original)
    {
        var tr = S(p["translatedText"]);
        string src;
        if (original || string.IsNullOrEmpty(tr))
        {
            src = S(p["tagged"]) ?? "";
            if (!src.Contains('<')) return new() { (S(p["text"]) ?? "", "") };
            var marker = S(p["style"]?["marker"]);
            if (!string.IsNullOrEmpty(marker)) src = marker + " " + src;
        }
        else
        {
            src = S(p["html"]);
            if (string.IsNullOrEmpty(src)) return new() { (tr, "") };
        }
        var runs = new List<(string, string)>();
        var on = new SortedSet<char>();
        int pos = 0;
        foreach (Match m in Tag.Matches(src))
        {
            if (m.Index > pos) runs.Add((WebUtility.HtmlDecode(src[pos..m.Index]), new string(on.ToArray())));
            char c = m.Groups[2].Value[0];
            if (m.Groups[1].Value == "/") on.Remove(c); else on.Add(c);
            pos = m.Index + m.Length;
        }
        if (pos < src.Length) runs.Add((WebUtility.HtmlDecode(src[pos..]), new string(on.ToArray())));
        if (runs.Count == 0) runs.Add(("", ""));
        return runs;
    }

    public static string PlainText(JsonNode p, bool original) => string.Concat(Runs(p, original).Select(r => r.Text));

    /// <summary>Đoạn viết từ phải sang trái: từ 1/3 số chữ cái trở lên là chữ Ả Rập/Do Thái (phần còn lại thường là email, tên riêng).</summary>
    public static bool IsRtl(string s) => s.Count(ch => ch is >= '\u0590' and <= '\u08FF' or >= '\uFB1D' and <= '\uFEFC') * 3 >= Math.Max(1, s.Count(char.IsLetter));

    /// <summary>Tên phông nhận được từ ảnh (vd "Segoe UI"), chỉ chữ/số/khoảng trắng để chèn an toàn vào CSS.</summary>
    public static string FontName(JsonNode p) =>
        S(p["style"]?["fontName"]) is { } n && Regex.IsMatch(n, @"^[A-Za-z0-9 ]{2,40}$") ? n : null;

    static HashSet<string> installed;
    /// <summary>Phông có cài trên máy này không (máy người dùng thường không có Roboto, Inter… → ô bản dịch dùng họ phông).</summary>
    public static bool Installed(string name) =>
        (installed ??= new HashSet<string>(FontFamily.Families.Select(f => f.Name), StringComparer.OrdinalIgnoreCase)).Contains(name);

    public static int Size(JsonNode p)
    {
        var sz = D(p["style"]?["size"]);
        if (sz > 0) return (int)sz;
        int lines = Math.Max(1, (p["blockIds"] as JsonArray)?.Count ?? 1);
        return Math.Max(10, (int)Math.Round(D(p["boundingBox"]?["height"]) / lines * 0.72));
    }

    /// <summary>HTML giữ định dạng gốc: phông, cỡ, đậm, nghiêng, gạch chân, màu, canh lề, thụt lề, ký hiệu đầu dòng.</summary>
    public static string Html(JsonNode res, bool original)
    {
        var sb = new StringBuilder();
        foreach (var p in Paras(res))
        {
            var st = p["style"];
            var css = new List<string> { $"font-size:{Math.Clamp(Size(p), 9, 48)}px", "margin:0 0 0.6em" };
            var font = S(st?["font"]);
            var name = FontName(p);
            if (font != null || name != null)
                css.Add("font-family:" + (name != null ? $"'{name}'," : "") + (CssFamily.TryGetValue(font ?? "sans", out var f) ? f : CssFamily["sans"]));
            if (B(st?["bold"])) css.Add("font-weight:700");
            if (B(st?["italic"])) css.Add("font-style:italic");
            if (B(st?["underline"])) css.Add("text-decoration:underline");
            string color = S(st?["color"]), bg = S(st?["bg"]);
            if (color != null && bg != null && color != bg)
            {
                css.Add("color:" + color);
                if (bg.ToLower() is not ("#ffffff" or "#fefefe" or "#fdfdfd")) css.Add("background:" + bg);
            }
            var align = S(st?["align"]);
            if (align is "center" or "right") css.Add("text-align:" + align);
            var indent = (int)D(st?["indent"]);
            if (indent > 0) css.Add($"margin-left:{indent}px");
            sb.Append($"<p{(IsRtl(PlainText(p, original)) ? " dir=\"rtl\"" : "")} style=\"{string.Join(";", css)}\">");
            foreach (var (text, on) in Runs(p, original))
            {
                var t = WebUtility.HtmlEncode(text).Replace("\n", "<br>");
                foreach (var tag in "biu") if (on.Contains(tag)) t = $"<{tag}>{t}</{tag}>";
                sb.Append(t);
            }
            sb.Append("</p>");
        }
        return sb.ToString();
    }

    public static string Text(JsonNode res, bool original) =>
        string.Join("\n\n", Paras(res).Select(p => original || string.IsNullOrEmpty(S(p["translatedText"])) ? S(p["text"]) : S(p["translatedText"])));

    /// <summary>Ảnh dịch máy chủ dựng (data URL PNG) → bytes, hoặc null.</summary>
    public static byte[] TranslatedPng(JsonNode res)
    {
        const string pre = "data:image/png;base64,";
        var u = S(res?["translatedImage"]);
        try { return u != null && u.StartsWith(pre) ? Convert.FromBase64String(u[pre.Length..]) : null; } catch { return null; }
    }

    public static byte[] Png(Bitmap b)
    {
        using var ms = new MemoryStream();
        b.Save(ms, ImageFormat.Png);
        return ms.ToArray();
    }
}
