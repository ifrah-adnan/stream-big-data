import { pool } from "@/app/lib/db";
import { NextResponse } from "next/server";
import QueryStream from "pg-query-stream";
import { createGzip } from "zlib";
import { Readable } from "stream";

export async function GET(request: Request) {
  const client = await pool.connect();

  const query = new QueryStream(
    "SELECT id, name, created_at FROM events",
    [],
    { batchSize: 5000 }
  );

  const pgStream = client.query(query);

  const readable = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      let buffer = "id,name,created_at\n";

      pgStream.on("data", (row: any) => {
        buffer += `${row.id},${row.name},${row.created_at}\n`;

        // flush every 5000 chars
        if (buffer.length >= 5000) {
          controller.enqueue(encoder.encode(buffer));
          buffer = "";
        }
      });

      pgStream.on("end", () => {
        if (buffer.length > 0) {
          const encoder = new TextEncoder();
          controller.enqueue(encoder.encode(buffer));
        }
        controller.close();
        client.release();
      });

      pgStream.on("error", (err: any) => {
        controller.error(err);
        client.release();
      });
    },
    cancel() {
      pgStream.destroy();
      client.release();
    },
  });

  const acceptEncoding = request.headers.get("accept-encoding") ?? "";
  const useGzip = acceptEncoding.includes("gzip");

  if (useGzip) {
    const nodeReadable = Readable.fromWeb(readable as any);
    const gzip = createGzip({ level: 1 });
    const compressed = nodeReadable.pipe(gzip);

    const webStream = new ReadableStream({
      start(controller) {
        compressed.on("data", (chunk: Buffer) => controller.enqueue(chunk));
        compressed.on("end", () => controller.close());
        compressed.on("error", (err) => controller.error(err));
      },
      cancel() { compressed.destroy(); },
    });

    return new NextResponse(webStream, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Encoding": "gzip",
        "Content-Disposition": "attachment; filename=events.csv",
        "Transfer-Encoding": "chunked",
      },
    });
  }

  return new NextResponse(readable, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=events.csv",
      "Transfer-Encoding": "chunked",
    },
  });
}