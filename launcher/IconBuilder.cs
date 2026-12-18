using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

internal static class IconBuilder
{
    private static readonly int[] Sizes = { 16, 24, 32, 48, 64, 128, 256 };

    [STAThread]
    private static int Main(string[] args)
    {
        if (args.Length < 2)
        {
            Console.Error.WriteLine("usage: IconBuilder <source-image> <output-ico>");
            return 1;
        }

        try
        {
            Build(args[0], args[1]);
            return 0;
        }
        catch (Exception error)
        {
            Console.Error.WriteLine(error);
            return 1;
        }
    }

    private static void Build(string sourcePath, string outputPath)
    {
        List<byte[]> images = new List<byte[]>();

        using (Image source = Image.FromFile(sourcePath))
        using (Bitmap master = Render(source, 256))
        {
            for (int i = 0; i < Sizes.Length; i++)
            {
                using (Bitmap bitmap = Render(master, Sizes[i]))
                {
                    images.Add(ToDib(bitmap));
                }
            }
        }

        using (
            FileStream stream = new FileStream(
                outputPath,
                FileMode.Create,
                FileAccess.Write
            )
        )
        using (BinaryWriter writer = new BinaryWriter(stream))
        {
            writer.Write((ushort)0);
            writer.Write((ushort)1);
            writer.Write((ushort)Sizes.Length);

            int offset = 6 + (16 * Sizes.Length);

            for (int i = 0; i < Sizes.Length; i++)
            {
                int size = Sizes[i];

                writer.Write((byte)(size == 256 ? 0 : size));
                writer.Write((byte)(size == 256 ? 0 : size));
                writer.Write((byte)0);
                writer.Write((byte)0);
                writer.Write((ushort)1);
                writer.Write((ushort)32);
                writer.Write((uint)images[i].Length);
                writer.Write((uint)offset);
                offset += images[i].Length;
            }

            for (int i = 0; i < images.Count; i++)
            {
                writer.Write(images[i]);
            }
        }
    }

    private static Bitmap Render(Image source, int size)
    {
        Bitmap bitmap = new Bitmap(size, size, PixelFormat.Format32bppArgb);

        using (Graphics graphics = Graphics.FromImage(bitmap))
        {
            graphics.Clear(Color.Transparent);
            graphics.InterpolationMode = InterpolationMode.HighQualityBicubic;
            graphics.SmoothingMode = SmoothingMode.HighQuality;
            graphics.PixelOffsetMode = PixelOffsetMode.HighQuality;
            graphics.CompositingQuality = CompositingQuality.HighQuality;
            graphics.DrawImage(source, new Rectangle(0, 0, size, size));
        }

        return bitmap;
    }

    private static byte[] ToDib(Bitmap bitmap)
    {
        int width = bitmap.Width;
        int height = bitmap.Height;
        BitmapData data = bitmap.LockBits(
            new Rectangle(0, 0, width, height),
            ImageLockMode.ReadOnly,
            PixelFormat.Format32bppArgb
        );
        int stride = data.Stride;
        byte[] pixels = new byte[Math.Abs(stride) * height];

        try
        {
            Marshal.Copy(data.Scan0, pixels, 0, pixels.Length);
        }
        finally
        {
            bitmap.UnlockBits(data);
        }

        using (MemoryStream stream = new MemoryStream())
        using (BinaryWriter writer = new BinaryWriter(stream))
        {
            writer.Write((uint)40);
            writer.Write((int)width);
            writer.Write((int)(height * 2));
            writer.Write((ushort)1);
            writer.Write((ushort)32);
            writer.Write((uint)0);
            writer.Write((uint)(width * height * 4));
            writer.Write((int)0);
            writer.Write((int)0);
            writer.Write((uint)0);
            writer.Write((uint)0);

            for (int y = height - 1; y >= 0; y--)
            {
                writer.Write(pixels, y * stride, width * 4);
            }

            int maskStride = ((width + 31) / 32) * 4;
            byte[] mask = new byte[maskStride];

            for (int y = 0; y < height; y++)
            {
                writer.Write(mask);
            }

            writer.Flush();
            return stream.ToArray();
        }
    }
}
