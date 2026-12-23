import { useEffect } from "react";
import { OFFER_TOTAL, STAND_PRICE } from "../lib/offer.js";
import LegalLinks from "../ui/LegalLinks.jsx";
import { SUPPORT_EMAIL } from "../lib/plans.js";

const TERMS_UPDATED = "23 December 2026";
const PRIVACY_UPDATED = "23 December 2026";
const COOKIES_UPDATED = "23 December 2026";

export default function Legal({ page }) {
  const contact = <>email us at <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></>;

  // Links like /terms#stand go straight to that part
  useEffect(() => {
    const id = window.location.hash.slice(1);
    const wait = id && setTimeout(() => document.getElementById(id)?.scrollIntoView(), 60);
    return () => clearTimeout(wait);
  }, [page]);

  return (
    <div className="legal mist">
      <main className="legal__in">
        <a className="legal__home" href="/">Review Gateway</a>
      {page === "privacy" ? (
        <div>
          <h1>Privacy Policy</h1>
          <p className="legal__date">Last updated {PRIVACY_UPDATED}</p>

          <h2>Who we are</h2>
          <p>Review Gateway is a service that lets local businesses collect customer feedback. It decides how and why personal data is used, so under UK data protection law it is the "controller" for the data of business account holders. For customer feedback, the business that gave you the link is also responsible for how it uses what you tell it. To contact us, {contact}.</p>

          <h2>What we collect</h2>
          <p><b>Business account holders:</b></p>
          <ul>
            <li>Your email address or phone number, and your password (passwords are stored hashed, so we cannot read them).</li>
            <li>Your business name and Google review link.</li>
            <li>Your plan, and how many reviews you have collected.</li>
          </ul>
          <p><b>Customers leaving feedback:</b></p>
          <ul>
            <li>The star rating you choose and the time you chose it.</li>
            <li>If you rate 3 stars or below, the message you type. Please do not include personal details such as phone numbers or addresses in it.</li>
            <li>Your name and email, only if you choose to add them. You can leave both blank and still send your rating or feedback.</li>
            <li>We do not use advertising cookies or trackers. See our <a href="/cookies">Cookies Policy</a>.</li>
          </ul>
          <p><b>Shops booking a free trial visit:</b> your shop's name and address, your name, your phone number or email, the time you pick, and when you agreed to the stand rules.</p>
          <p><b>Payments:</b> payments are handled by Stripe. Card details go straight to Stripe and we never see or store them. We receive confirmation that a payment was made.</p>

          <h2>Why we use it, and our legal basis</h2>
          <ul>
            <li>To run your account, show your dashboard and take payment. Basis: performing our contract with you.</li>
            <li>To pass customer feedback to the business it was meant for. Basis: our legitimate interests, and those of the business, in receiving feedback.</li>
            <li>If you add your name or email, to show the business who the feedback is from and let it reply to you. Basis: legitimate interests. It is not permission to send you marketing.</li>
            <li>To arrange and carry out a trial visit you book. Basis: taking steps you asked for before a contract.</li>
            <li>To keep the service secure and working. Basis: legitimate interests.</li>
          </ul>

          <h2>Who we share it with</h2>
          <p>Only the companies that help us run the service: Supabase (database and login), Vercel (website hosting), Stripe (payments), Resend (sends password reset emails, and emails us when a shop signs up, books a visit or nears its free limit), and Cloudflare and Google (deliver and store the emails you send us). Feedback is shown only to the business it is for. We do not sell personal data.</p>

          <h2>Where it is stored</h2>
          <p>Some of these providers may process data outside the UK. Where they do, they use approved safeguards for international transfers.</p>

          <h2>How long we keep it</h2>
          <p>We keep account data while your account is open. If we set up an account for a business in advance, using its public contact details, and the business declines, the account and its details are deleted. Feedback is kept until the business deletes it or the account is closed. Trial bookings are deleted about 3 months after the visit date. You can ask us to delete your data at any time. We keep payment records for as long as the law requires.</p>

          <h2>Your rights</h2>
          <p>You can ask to see, correct or delete your personal data, to restrict or object to how we use it, or to receive a copy. To do this, {contact}. If you are not happy with how we handle your data you can complain to the Information Commissioner's Office at ico.org.uk.</p>
        </div>
      ) : page === "cookies" ? (
        <div>
          <h1>Cookies Policy</h1>
          <p className="legal__date">Last updated {COOKIES_UPDATED}</p>

          <h2>The short version</h2>
          <p>We don't set any cookies. We don't track you, show adverts, or use analytics. That's why you don't see a cookie pop-up here.</p>

          <h2>What we store on your device</h2>
          <p>If you log in to a shop account, your browser saves a login key in its local storage. It keeps you logged in, and it is removed when you log out. The site can't keep you logged in without it, so it doesn't need your permission.</p>
          <p>If you are a customer leaving a rating, or just looking around, we save nothing on your device.</p>

          <h2>Other websites</h2>
          <p>Some buttons take you to other websites, such as Google to leave a review or Stripe to pay. They may use their own cookies, and their own policies cover that.</p>

          <h2>Clearing it</h2>
          <p>Log out, or clear this site's data in your browser settings. If we ever start using cookies that need your permission, we'll ask first and update this page.</p>
        </div>
      ) : page === "copyright" ? (
        <div>
          <h1>Copyright</h1>
          <p className="legal__date">© 2026 Review Gateway. All rights reserved.</p>

          <h2>Our work</h2>
          <p>The design, words, pictures and code we made for this website belong to Review Gateway. Please don't copy or resell them without asking us first. Open source software used on the site belongs to its own makers, under their own licences.</p>

          <h2>Other people's names</h2>
          <p>Google is a trademark of Google LLC. Review Gateway is not part of Google or endorsed by it. Shop names and logos belong to the shops that use them.</p>

          <h2>Reviews and feedback</h2>
          <p>What a customer writes stays theirs. By sending it, they let us store it and show it to the shop it is for.</p>

          <h2>Seen something of yours?</h2>
          <p>If you think something here uses your work without permission, tell us and we'll look into it. To do this, {contact}.</p>
        </div>
      ) : (
        <div>
          <h1>Terms of Service</h1>
          <p className="legal__date">Last updated {TERMS_UPDATED}</p>

          <h2>The service</h2>
          <p>Review Gateway lets a business share a link or NFC card with customers, collect a star rating, send happy customers on to the business's Google review page, and receive private feedback from customers who had a poor experience. By creating an account you agree to these terms.</p>

          <h2>Your account</h2>
          <ul>
            <li>Give accurate details and keep your password safe. You are responsible for what happens on your account.</li>
            <li>You must be allowed to enter a contract for your business.</li>
          </ul>

          <h2 id="stand">Your stand</h2>
          <ul>
            <li>The stand is on loan while you use your 30 free reviews. It costs nothing to try, and it still belongs to us.</li>
            <li>When your 30 free reviews are used, you can pick a paid plan or give the stand back. If you want to stop sooner, you can give it back then.</li>
            <li>If you give it back, we'll arrange a time to collect it. There is no charge.</li>
            <li>The first {OFFER_TOTAL} shops on a paid plan keep their stand for free. It becomes yours when your first payment goes through, and you keep it even if you cancel later.</li>
            <li>After those {OFFER_TOTAL} places have gone, keeping the stand costs {STAND_PRICE}, paid once. We'll tell you before you pay for a plan.</li>
            <li>Please look after the stand while it is on loan, and don't change or rewrite the link on it.</li>
          </ul>

          <h2>Plans and payment</h2>
          <ul>
            <li>The Free plan includes 30 reviews in total. Starter, Growth and Pro are monthly subscriptions at the prices shown on the Settings page, with the review allowance shown for each.</li>
            <li>After your 30 free reviews, your customer page keeps working and we keep saving new reviews. You can see the new ones once you pick a paid plan. The reviews you could already see stay visible, even if you cancel later.</li>
            <li>Subscriptions are billed monthly in advance by Stripe and renew automatically until cancelled.</li>
            <li>You can cancel at any time from the link in Settings or in your Stripe receipt. Your plan then continues until the end of the period you have paid for, and your account moves back to Free afterwards.</li>
            <li>Payments already made are not refundable, except where the law says otherwise.</li>
          </ul>

          <h2>How you may use it</h2>
          <ul>
            <li>Follow Google's rules about reviews. You must not offer rewards for reviews, post fake reviews, or use the service to mislead people.</li>
            <li>Do not use the service for anything unlawful, to harass anyone, or to try to break or overload it.</li>
            <li>You are responsible for how you use the feedback you receive, including handling it lawfully.</li>
            <li>If a customer gives their name or email, use it to reply to their feedback. Do not send them marketing unless they have separately agreed to it, and delete their details if they ask.</li>
          </ul>

          <h2>Availability</h2>
          <p>We work to keep the service running but cannot promise it will always be available or error free. We may change or remove features, and will try to give notice of significant changes.</p>

          <h2>Our responsibility</h2>
          <p>Nothing in these terms limits liability that cannot lawfully be limited. Otherwise, the service is provided as it is, and our total liability to you is limited to the amount you paid us in the 12 months before the problem arose. We are not liable for lost profits or indirect losses.</p>

          <h2>Ending things</h2>
          <p>You can stop using the service at any time. We may suspend or close an account that breaks these terms.</p>

          <h2>General</h2>
          <p>These terms are governed by the law of England and Wales, and the courts of England and Wales have jurisdiction. We may update these terms, and the date at the top will change when we do. Questions: {contact}. See also our <a href="/privacy">Privacy Policy</a> and <a href="/cookies">Cookies Policy</a>.</p>
        </div>
      )}
        <nav className="legal__nav" aria-label="Policies"><LegalLinks /></nav>
      </main>
    </div>
  );
}
