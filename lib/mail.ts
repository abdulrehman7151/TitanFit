import { connect as netConnect, type Socket } from "node:net";
import { connect as tlsConnect } from "node:tls";

// Sends mail through Gmail SMTP. Credentials come only from env:
// SMTP_USER (default thedinedesk@gmail.com) and SMTP_PASS / GMAIL_APP_PASSWORD
// (a Google App Password Mani creates and sets in Vercel — never in code/chat).
function readLine(socket: Socket): Promise<string> {
  return new Promise((resolve, reject) => {
    let buffer = "";
    const onData = (chunk: Buffer) => {
      buffer += chunk.toString("utf8");
      const lines = buffer.split("\r\n");
      // Final SMTP line: "250 text" (space, not hyphen, after the code)
      const last = lines.filter(Boolean).at(-1) ?? "";
      if (/^\d{3} /.test(last)) {
        socket.off("data", onData);
        socket.off("error", onError);
        resolve(buffer);
      }
    };
    const onError = (error: Error) => {
      socket.off("data", onData);
      reject(error);
    };
    socket.on("data", onData);
    socket.on("error", onError);
  });
}

async function command(socket: Socket, line: string, expect: string) {
  socket.write(`${line}\r\n`);
  const reply = await readLine(socket);
  if (!reply.startsWith(expect)) {
    throw new Error(`SMTP rejected ${line.split(" ")[0]}: ${reply.slice(0, 120)}`);
  }
  return reply;
}

export async function sendMail(to: string, subject: string, text: string) {
  const user = process.env.SMTP_USER ?? "thedinedesk@gmail.com";
  const pass = process.env.SMTP_PASS ?? process.env.GMAIL_APP_PASSWORD;
  if (!pass) throw new Error("SMTP_PASS / GMAIL_APP_PASSWORD is not set.");
  const host = process.env.SMTP_HOST ?? "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT ?? 587);

  let socket: Socket = netConnect(port, host);
  socket.setTimeout(15000, () => socket.destroy(new Error("SMTP timeout")));
  await readLine(socket); // greeting
  await command(socket, `EHLO titanfit`, "250");
  await command(socket, "STARTTLS", "220");
  socket = tlsConnect({ socket, servername: host });
  await new Promise<void>((resolve, reject) => {
    socket.once("secureConnect", resolve);
    socket.once("error", reject);
  });
  await command(socket, `EHLO titanfit`, "250");
  await command(socket, "AUTH LOGIN", "334");
  await command(socket, Buffer.from(user).toString("base64"), "334");
  await command(socket, Buffer.from(pass).toString("base64"), "235");
  await command(socket, `MAIL FROM:<${user}>`, "250");
  await command(socket, `RCPT TO:<${to}>`, "250");
  await command(socket, "DATA", "354");
  const body = [
    `From: TitanFit <${user}>`,
    `To: <${to}>`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="utf-8"',
    "",
    text.replace(/^\./gm, ".."),
    ".",
  ].join("\r\n");
  await command(socket, body, "250");
  socket.write("QUIT\r\n");
  socket.end();
}
