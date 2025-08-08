export async function sendEmail(to: string, subject: string, html: string) {
  // TODO: integrate with a real email provider (e.g., Resend, SendGrid)
  console.log('Email ->', { to, subject });
}