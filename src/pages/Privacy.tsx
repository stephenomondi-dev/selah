import React from 'react'
import { X } from 'lucide-react'

const Privacy: React.FC = () => {
  return (
    <div className="min-h-screen bg-night-bg text-night-text">
      <div className="max-w-4xl mx-auto px-4 py-16">
        <div className="flex items-center justify-between mb-8">
          <h1 className="font-display text-3xl font-semibold text-night-gold">Privacy Policy</h1>
          <a href="#/" className="text-night-muted hover:text-night-text">
            <X size={24} />
          </a>
        </div>

        <div className="space-y-8 text-night-muted">
          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">1. Information We Collect</h2>
            <p className="mb-4">
              We collect information you provide directly, including your email address, name (if provided), and any content you create within the Service (journal entries, prayer requests, scripture memory verses, etc.).
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">2. Authentication via Supabase</h2>
            <p className="mb-4">
              We use Supabase for user authentication. Supabase securely stores your authentication credentials and provides user identity verification. We only store your user ID and profile information as necessary for the Service.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">3. Data Storage</h2>
            <p className="mb-4">
              Your spiritual content (journal entries, prayer requests, scripture memory, deeds, etc.) is stored in Supabase's PostgreSQL database. This data is encrypted in transit and at rest using industry-standard encryption protocols.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">4. Payment Processing via IntaSend</h2>
            <p className="mb-4">
              Subscription payments are processed through IntaSend. We do not store or have access to your full payment card details. IntaSend handles all payment processing in compliance with PCI DSS standards.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">5. AI Usage and Credits</h2>
            <p className="mb-4">
              Your AI interactions are processed through Groq API via our Cloudflare Worker backend. We log token usage and credit consumption for billing purposes. We do not share your AI conversations with third parties.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">6. Data Retention</h2>
            <p className="mb-4">
              Your data is retained for as long as your account is active. Upon account deletion, your personal data will be permanently deleted within 30 days, except as required by law for legitimate business purposes.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">7. Data Sharing</h2>
            <p className="mb-4">
              We do not sell, rent, or trade your personal information. We may share data only with:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-2">
              <li>Supabase (authentication and data storage)</li>
              <li>IntaSend (payment processing)</li>
              <li>Groq (AI processing, via our backend proxy)</li>
              <li>Service providers necessary to operate the Service</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">8. Your Rights</h2>
            <p className="mb-4">
              You have the right to:
            </p>
            <ul className="list-disc pl-6 mb-4 space-y-2">
              <li>Access your personal data</li>
              <li>Correct inaccurate data</li>
              <li>Delete your account and associated data</li>
              <li>Export your data (for Pro and Lifetime subscribers)</li>
              <li>Opt out of marketing communications</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">9. Security</h2>
            <p className="mb-4">
              We implement reasonable security measures to protect your data, including encryption, secure authentication, and access controls. However, no method of transmission over the Internet is 100% secure.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">10. Children's Privacy</h2>
            <p className="mb-4">
              The Service is not intended for children under 13. We do not knowingly collect personal information from children under 13.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">11. Changes to Privacy Policy</h2>
            <p className="mb-4">
              We may update this Privacy Policy from time to time. We will notify users of significant changes via email or in-app notification.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-night-text mb-4">12. Contact Information</h2>
            <p className="mb-4">
              For privacy-related inquiries, please contact us at privacy@selah.evalora-studio.workers.dev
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

export default Privacy
