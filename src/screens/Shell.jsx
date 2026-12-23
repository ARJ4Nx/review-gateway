import { Mark } from "../ui/bits.jsx";

// Centred panel used by log in, sign up and first login
export function Panel({ title, children, ...rest }) {
  return (
    <div className="shell mist">
      <a className="shell__home" href="./"><Mark size={26} />Review Gateway</a>
      <main className="shell__panel glass" {...rest}>
        <h1>{title}</h1>
        {children}
      </main>
      <p className="shell__legal"><a href="?page=terms">Terms</a><a href="?page=privacy">Privacy</a></p>
    </div>
  );
}

export function Loading() {
  return <div className="shell mist" role="status"><span className="spin" /><span className="sr">Loading</span></div>;
}

export function Notice({ title, children }) {
  return (
    <div className="shell mist">
      <div className="shell__notice"><h1>{title}</h1>{children}</div>
    </div>
  );
}
