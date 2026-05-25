import nodemailer from 'nodemailer';

function createTransporter() {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD,
    },
  });
}

export async function sendOTPEmail(to: string, otp: string, name: string): Promise<void> {
  if (process.env.NODE_ENV !== 'production') {
    console.log('DEV OTP for', to, ':', otp);
    return;
  }

  const transporter = createTransporter();

  await transporter.sendMail({
    from: `"HealthSystem" <${process.env.GMAIL_USER}>`,
    to,
    subject: 'Your Password Reset OTP',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Password Reset Request</h2>
        <p>Hello ${name},</p>
        <p>Your one-time password (OTP) for resetting your password is:</p>
        <div style="background-color: #f4f4f4; padding: 20px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 8px; margin: 20px 0;">
          ${otp}
        </div>
        <p>This OTP is valid for <strong>10 minutes</strong>.</p>
        <p>If you did not request a password reset, please ignore this email.</p>
        <p>Best regards,<br/>The HealthSystem Team</p>
      </div>
    `,
  });
}
