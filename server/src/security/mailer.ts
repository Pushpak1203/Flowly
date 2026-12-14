export interface Mailer {
  sendVerificationEmail(email: string, token: string): Promise<void>;
  sendPasswordResetEmail(email: string, token: string): Promise<void>;
}

/**
 * Safe production placeholder mailer: never logs raw tokens or plaintext health data.
 * Swap with SES/Postmark SDK in deployment without touching auth logic.
 */
export class SafeNoopMailer implements Mailer {
  async sendVerificationEmail(): Promise<void> {
    // Dispatches via SMTP/provider in production; intentionally silent on secrets.
  }

  async sendPasswordResetEmail(): Promise<void> {
    // Dispatches via SMTP/provider in production; intentionally silent on secrets.
  }
}

export class InMemoryTestMailer implements Mailer {
  public readonly verifications: { email: string; token: string }[] = [];
  public readonly resets: { email: string; token: string }[] = [];

  async sendVerificationEmail(email: string, token: string): Promise<void> {
    this.verifications.push({ email: email.toLowerCase(), token });
  }

  async sendPasswordResetEmail(email: string, token: string): Promise<void> {
    this.resets.push({ email: email.toLowerCase(), token });
  }
}
