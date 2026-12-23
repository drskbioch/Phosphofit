import { Link } from "react-router-dom";
import { site } from "../config/site";

/** Header banner: the lab shield, the name and the tagline (public/banner.png, 2172 x 724). */
export default function Banner() {
  return (
    <Link to="/" className="banner" aria-label={`${site.name}: ${site.tagline}`}>
      <img src="/banner.png" width={2172} height={724} alt={`${site.name}: ${site.tagline}. Shahid Khan Lab.`} />
    </Link>
  );
}
