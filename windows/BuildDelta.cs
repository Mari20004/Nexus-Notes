using System;
using System.IO;
using System.Runtime.InteropServices;

internal static class BuildDelta {
    [DllImport("msi.dll", CharSet = CharSet.Unicode)]
    static extern uint MsiOpenDatabase(string path, IntPtr mode, out uint database);
    [DllImport("msi.dll", CharSet = CharSet.Unicode)]
    static extern uint MsiDatabaseOpenView(uint database, string query, out uint view);
    [DllImport("msi.dll")]
    static extern uint MsiViewExecute(uint view, uint record);
    [DllImport("msi.dll")]
    static extern uint MsiViewFetch(uint view, out uint record);
    [DllImport("msi.dll")]
    static extern uint MsiRecordReadStream(uint record, uint field, [Out] byte[] buffer, ref uint count);
    [DllImport("msi.dll")]
    static extern uint MsiCloseHandle(uint handle);

    static void Check(uint result) {
        if (result != 0) throw new IOException("Windows Installer error " + result);
    }

    static void ExtractCabinet(string msi, string cabinet) {
        uint database = 0, view = 0, record = 0;
        try {
            Check(MsiOpenDatabase(msi, IntPtr.Zero, out database));
            Check(MsiDatabaseOpenView(database, "SELECT `Data` FROM `_Streams` WHERE `Name`='app.cab'", out view));
            Check(MsiViewExecute(view, 0));
            Check(MsiViewFetch(view, out record));
            using (var output = File.Create(cabinet)) {
                var buffer = new byte[65536];
                uint count;
                do {
                    count = (uint)buffer.Length;
                    Check(MsiRecordReadStream(record, 1, buffer, ref count));
                    output.Write(buffer, 0, (int)count);
                } while (count != 0);
            }
        } finally {
            if (record != 0) MsiCloseHandle(record);
            if (view != 0) MsiCloseHandle(view);
            if (database != 0) MsiCloseHandle(database);
        }
    }

    static void Main(string[] args) {
        if (args.Length == 3 && args[0] == "cabinet") {
            ExtractCabinet(args[1], args[2]);
            return;
        }
        if (args.Length != 3) throw new ArgumentException("Expected source, target and staging directory.");
        var source = File.ReadAllBytes(args[0]);
        var target = File.ReadAllBytes(args[1]);
        var patch = Delta.Create(source, target);
        var expected = Delta.Sha256(target);
        if (Delta.Sha256(Delta.Apply(source, patch)) != expected)
            throw new IOException("The patch did not reproduce the target executable.");
        File.WriteAllBytes(Path.Combine(args[2], "patch.bin"), patch);
        File.WriteAllLines(Path.Combine(args[2], "hashes.txt"), new[] { Delta.Sha256(source), expected });
    }
}
