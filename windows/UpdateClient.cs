using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Reflection;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

internal sealed class UpdateClient {
    const string Repository = "Mari20004/Nexus-Notes";
    internal readonly Version Version;
    readonly string url;
    readonly string digest;
    readonly int size;

    static UpdateClient() {
        // The framework compiler targets CLR 4, whose default can predate TLS 1.2.
        ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
    }

    UpdateClient(Version version, Asset asset) {
        Version = version;
        url = asset.browser_download_url;
        digest = asset.digest.Substring(7);
        size = asset.size;
    }

    sealed class Release {
        public string tag_name { get; set; }
        public Asset[] assets { get; set; }
    }

    sealed class Asset {
        public string name { get; set; }
        public string browser_download_url { get; set; }
        public string digest { get; set; }
        public string state { get; set; }
        public int size { get; set; }
    }

    internal static UpdateClient Check() {
        var current = Assembly.GetExecutingAssembly().GetName().Version;
        var endpoint = "https://api.github.com/repos/" + Repository + "/releases/latest";
        var json = Encoding.UTF8.GetString(Download(endpoint, 2 * 1024 * 1024, true));
        var release = new JavaScriptSerializer().Deserialize<Release>(json);
        Version latest;
        if (release == null || !TryVersion(release.tag_name, out latest) || latest <= current || release.assets == null)
            return null;
        var name = "Nexus-Notes-Update-from-" + current.ToString(3) + "-x64.exe";
        var expectedUrl = "https://github.com/" + Repository + "/releases/download/" + release.tag_name + "/" + name;
        var asset = release.assets.FirstOrDefault(a => a.name == name && a.browser_download_url == expectedUrl
            && a.state == "uploaded" && a.size > 0 && a.size < 64 * 1024 * 1024
            && Regex.IsMatch(a.digest ?? "", @"\Asha256:[a-f0-9]{64}\z"));
        return asset == null ? null : new UpdateClient(latest, asset);
    }

    static bool TryVersion(string tag, out Version version) {
        version = null;
        if (!Regex.IsMatch(tag ?? "", @"\Av?[0-9]+\.[0-9]+(?:\.[0-9]+)?\z")) return false;
        Version parsed;
        if (!Version.TryParse(tag.TrimStart('v'), out parsed)) return false;
        version = new Version(parsed.Major, parsed.Minor, Math.Max(parsed.Build, 0), 0);
        return true;
    }

    internal byte[] Fetch() {
        byte[] bytes = Download(url, size, false);
        if (bytes.Length != size || Delta.Sha256(bytes) != digest)
            throw new IOException("Контрольная сумма файла обновления не совпала.");
        return bytes;
    }

    static byte[] Download(string url, int limit, bool api) {
        var request = (HttpWebRequest)WebRequest.Create(url);
        request.UserAgent = "Nexus-Notes";
        request.Timeout = 12000;
        request.ReadWriteTimeout = 12000;
        request.MaximumAutomaticRedirections = 4;
        if (api) {
            request.Accept = "application/vnd.github+json";
            request.Headers["X-GitHub-Api-Version"] = "2022-11-28";
        }
        var elapsed = Stopwatch.StartNew();
        using (var response = (HttpWebResponse)request.GetResponse())
        using (var input = response.GetResponseStream())
        using (var output = new MemoryStream()) {
            if (response.ResponseUri.Scheme != Uri.UriSchemeHttps || response.ContentLength > limit)
                throw new IOException("Недопустимый ответ сервера обновлений.");
            var buffer = new byte[32768];
            int count;
            while ((count = input.Read(buffer, 0, buffer.Length)) != 0) {
                if (output.Length + count > limit || elapsed.Elapsed.TotalSeconds > 120)
                    throw new IOException("Загрузка обновления не завершилась вовремя.");
                output.Write(buffer, 0, count);
            }
            return output.ToArray();
        }
    }
}
