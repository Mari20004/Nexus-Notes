using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Text;
using System.Windows.Forms;

internal static class Updater {
    const string Name = "Nexus Notes";

    [STAThread]
    static void Main(string[] args) {
        if (args.Length == 3 && args[0] == "--verify") {
            try { File.WriteAllBytes(args[2], Apply(args[1])); }
            catch { Environment.ExitCode = 1; }
            return;
        }
        var installed = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Programs", Name, Name + ".exe");
        string target = args.Length == 4 && args[0] == "--apply" ? args[1] : installed;
        bool oldAppClosed = false;
        try {
            if (args.Length == 4 && args[0] == "--apply") {
                WaitForApp(int.Parse(args[2]), long.Parse(args[3]), target);
                oldAppClosed = true;
            } else if (args.Length == 0) {
                if (MessageBox.Show("Закройте Nexus Notes перед обновлением. Установить патч сейчас?",
                    Name, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
            } else {
                throw new ArgumentException("Не удалось определить путь к установленному приложению.");
            }
            ReplaceAndRestart(target);
        } catch (Exception error) {
            MessageBox.Show("Обновление не установлено.\n\n" + error.Message, Name, MessageBoxButtons.OK, MessageBoxIcon.Warning);
            if (oldAppClosed && File.Exists(target)) {
                try { StartApp(target); } catch { }
            }
        } finally {
            try { RemoveAfterExit(); } catch { }
        }
    }

    static void WaitForApp(int pid, long ticks, string target) {
        Process parent;
        try { parent = Process.GetProcessById(pid); }
        catch (ArgumentException) { return; }
        using (parent) {
            try {
                if (parent.StartTime.ToUniversalTime().Ticks != ticks) return;
                if (!String.Equals(parent.MainModule.FileName, target, StringComparison.OrdinalIgnoreCase))
                    throw new IOException("Путь к открытому приложению изменился.");
                if (!parent.WaitForExit(60000)) throw new IOException("Приложение не успело закрыться.");
            } catch (InvalidOperationException) {
                if (!parent.HasExited) throw;
            }
        }
    }

    static byte[] Apply(string target) {
        var assembly = Assembly.GetExecutingAssembly();
        string before, after;
        using (var reader = new StreamReader(assembly.GetManifestResourceStream("hashes"))) {
            before = reader.ReadLine();
            after = reader.ReadLine();
        }
        var original = File.ReadAllBytes(target);
        if (Delta.Sha256(original) != before)
            throw new IOException("Этот патч предназначен для другой сборки Nexus Notes.");
        byte[] patch;
        using (var resource = assembly.GetManifestResourceStream("delta"))
        using (var stream = new MemoryStream()) {
            resource.CopyTo(stream);
            patch = stream.ToArray();
        }
        var updated = Delta.Apply(original, patch);
        if (Delta.Sha256(updated) != after)
            throw new IOException("Проверка обновлённого файла не прошла.");
        return updated;
    }

    static void ReplaceAndRestart(string target) {
        string staged = target + "." + Guid.NewGuid().ToString("N") + ".new";
        string backup = staged + ".bak";
        try {
            File.WriteAllBytes(staged, Apply(target));
            File.Replace(staged, target, backup, true);
            try { StartApp(target); }
            catch {
                File.Replace(backup, target, null, true);
                throw;
            }
            try { File.Delete(backup); } catch (IOException) { }
        } finally {
            File.Delete(staged);
        }
    }

    static void StartApp(string target) {
        using (var process = Process.Start(new ProcessStartInfo(target) {
            UseShellExecute = false,
            WorkingDirectory = Path.GetDirectoryName(target)
        })) {
            if (process == null) throw new IOException("Не удалось открыть приложение.");
        }
    }

    static void RemoveAfterExit() {
        string self = Assembly.GetExecutingAssembly().Location;
        int pid;
        using (var process = Process.GetCurrentProcess()) pid = process.Id;
        // Encode the path separately so even quotes and shell metacharacters stay data.
        string path = Convert.ToBase64String(Encoding.Unicode.GetBytes(self));
        string script = "$file=[Text.Encoding]::Unicode.GetString([Convert]::FromBase64String('" + path
            + "')); Wait-Process -Id " + pid + " -Timeout 45 -ErrorAction SilentlyContinue; "
            + "Remove-Item -LiteralPath $file -Force -ErrorAction SilentlyContinue; "
            + "$dir=Split-Path -LiteralPath $file; "
            + "if ((Split-Path $dir -Leaf) -match '^NexusNotes-Update-[0-9a-f]{32}$') "
            + "{ try {[IO.Directory]::Delete($dir)}catch{} }";
        string encoded = Convert.ToBase64String(Encoding.Unicode.GetBytes(script));
        string shell = Path.Combine(Environment.SystemDirectory, @"WindowsPowerShell\v1.0\powershell.exe");
        using (Process.Start(new ProcessStartInfo(shell, "-NoProfile -NonInteractive -EncodedCommand " + encoded) {
            CreateNoWindow = true,
            UseShellExecute = false,
            WindowStyle = ProcessWindowStyle.Hidden
        })) { }
    }
}
