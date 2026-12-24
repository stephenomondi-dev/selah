import React from 'react'
import { X } from 'lucide-react'

const Terms: React.FC = () => {
  return (
    <div className="min-h-screen bg-night-bg text-night-text">
      <div className="max-w-4xl mx-auto px-4 py-16">
        <div className="flex items-center justify-between mb-8">
          <h1 className="font-display text-3xl font-semibold text-night-gold">Terms of Service</h1>
          <a href="#/" className="text-night-muted hover:text-night-text">
            <X size={24} />
          </a>
        </div>

        <div className="space-y-8 text-night-muted">
          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">1. Acceptance of Terms</h2>
            <p className="mb-4">
              By accessing and using Selah: Before the Throne ("the Service"), you agree to be bound by these Terms of Service. If you do not agree to these terms, please do not use the Service.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">2. Account Registration</h2>
            <p className="mb-4">
              To use certain features of the Service, you must register an account using Supabase authentication. You are responsible for maintaining the confidentiality of your account credentials and for all activities that occur under your account.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">3. Subscription and Credits</h2>
            <p className="mb-4">
              Selah offers subscription tiers (Free Trial, Starter, Pro, Lifetime) with varying credit allowances for AI-powered spiritual guidance. Credits are consumed based on AI token usage. Credits are non-refundable except as required by law.
            </p>
            <p className="mb-4">
              Payments are processed through IntaSend. By subscribing, you authorize IntaSend to charge your payment method for the selected subscription plan.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">4. AI Services</h2>
            <p className="mb-4">
              The AI-powered spiritual guidance is provided for informational and inspirational purposes only. It does not constitute medical, legal, financial, or professional advice. For serious matters, please consult qualified professionals.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">5. Data Storage and Privacy</h2>
            <p className="mb-4">
              Your personal data, journal entries, prayer requests, and spiritual content are stored securely using Supabase. We implement industry-standard security measures to protect your data. Please refer to our Privacy Policy for detailed information.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">6. User Content</h2>
            <p className="mb-4">
              You retain ownership of all content you create within the Service. By using the Service, you grant us a license to store, process, and display your content solely for providing the Service to you.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">7. Termination</h2>
            <p className="mb-4">
              We reserve the right to suspend or terminate your account if you violate these Terms or engage in fraudulent or harmful activities. You may cancel your subscription at any time through the Settings page.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">8. Limitation of Liability</h2>
            <p className="mb-4">
              To the fullest extent permitted by law, Selah shall not be liable for any indirect, incidental, special, or consequential damages arising from your use of the Service.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">9. Changes to Terms</h2>
            <p className="mb-4">
              We may update these Terms from time to time. Continued use of the Service after changes constitutes acceptance of the updated Terms.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">10. Contact Information</h2>
            <p className="mb-4">
              For questions about these Terms, please contact us at support@selah.evalora-studio.workers.dev
            </p>
          </section>

          <section>
            <p className="text-sm">
              Last updated: December 2024
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}

export default Terms
