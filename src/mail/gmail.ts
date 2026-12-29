import nodemailer from "nodemailer";
import { render, type Digest } from "./render.js";

export function gmailSender(env: Record<string, string | undefined>) {
  const user = env.GMAIL_USER;
  const pass = env.GMAIL_APP_PASSWORD?.replace(/\s/g, ""); // Google l'affiche avec des espaces
  if (!user || !pass) throw new Error("GMAIL_USER ou GMAIL_APP_PASSWORD manquant");
  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass },
    connectionTimeout: 15_000, socketTimeout: 20_000,
  });
  return async (digest: Digest) => {
    await transport.sendMail({ from: { name: "Alertes emploi", address: user }, to: env.MAIL_TO || user, ...render(digest) });
  };
}
