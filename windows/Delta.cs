using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Security.Cryptography;

internal static class Delta {
    [StructLayout(LayoutKind.Sequential)]
    struct Input {
        public IntPtr Buffer;
        public UIntPtr Size;
        public int Editable;
        public Input(GCHandle handle, byte[] bytes) {
            Buffer = handle.AddrOfPinnedObject();
            Size = (UIntPtr)bytes.Length;
            Editable = 0;
        }
    }

    [StructLayout(LayoutKind.Sequential)]
    struct Output {
        public IntPtr Buffer;
        public UIntPtr Size;
    }

    [DllImport("msdelta.dll", SetLastError = true)]
    static extern bool CreateDeltaB(ulong types, ulong flags, ulong reset, Input source, Input target,
        Input sourceOptions, Input targetOptions, Input globalOptions, IntPtr time, uint hash, out Output result);

    [DllImport("msdelta.dll", SetLastError = true)]
    static extern bool ApplyDeltaB(ulong flags, Input source, Input delta, out Output result);

    [DllImport("msdelta.dll")]
    static extern bool DeltaFree(IntPtr buffer);

    public static string Sha256(byte[] bytes) {
        using (var sha = SHA256.Create())
            return BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-", "").ToLowerInvariant();
    }

    public static byte[] Create(byte[] source, byte[] target) {
        return Process(source, target, true);
    }

    public static byte[] Apply(byte[] source, byte[] patch) {
        return Process(source, patch, false);
    }

    static byte[] Process(byte[] source, byte[] other, bool create) {
        var first = GCHandle.Alloc(source, GCHandleType.Pinned);
        var second = GCHandle.Alloc(other, GCHandleType.Pinned);
        try {
            Output output;
            var input = new Input(first, source);
            var operand = new Input(second, other);
            // DELTA_FILE_TYPE_RAW also supports payloads such as the embedded ZIP.
            if (!(create
                ? CreateDeltaB(1, 0, 0, input, operand, new Input(), new Input(), new Input(), IntPtr.Zero, 0, out output)
                : ApplyDeltaB(0, input, operand, out output)))
                throw new Win32Exception(Marshal.GetLastWin32Error());
            try {
                var bytes = new byte[checked((int)output.Size.ToUInt64())];
                Marshal.Copy(output.Buffer, bytes, 0, bytes.Length);
                return bytes;
            } finally { DeltaFree(output.Buffer); }
        } finally {
            second.Free();
            first.Free();
        }
    }
}
