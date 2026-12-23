import { OFFER_TOTAL } from "../lib/offer.js";
import "./offer.css";

// Shows nothing until the real number is known, and nothing once every place has gone
export default function Offer({ offer }) {
  if (!offer?.open) return null;
  return (
    <div className="offer">
      <p><b>First {OFFER_TOTAL} shops keep their stand free</b> when they pick a plan.</p>
      {offer.taken !== null && (
        <>
          <i role="presentation"><b style={{ transform: `scaleX(${offer.taken / OFFER_TOTAL})` }} /></i>
          <p className="offer__count">{offer.taken} of {OFFER_TOTAL} places taken</p>
        </>
      )}
    </div>
  );
}
