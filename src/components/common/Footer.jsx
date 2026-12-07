import { Heart, Mail, MapPin, Phone } from 'lucide-react';

export const Footer = () => {
  return (
    <footer className="bg-linear-to-b from-[#0A1424] to-[#050A12] border-t border-white/5 pt-16 pb-8 mt-20 text-text-muted text-sm">
      <div className="max-w-7xl mx-auto px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-12">
          {/* Brand */}
          <div className="md:col-span-1">
            <div className="flex items-center gap-3 mb-5">
              <span className="h-10 w-10 grid place-items-center rounded-sm border border-brand/40 bg-black/40 text-brand font-serif text-sm tracking-wide" aria-hidden="true">RT</span>
              <span className="text-white font-serif text-sm tracking-[0.18em] leading-5">
                ROYAL THALASSA<br />
                <small className="text-[0.58rem] tracking-[0.2em] text-text-dim">MONASTIR</small>
              </span>
            </div>
            <p className="text-[0.85rem] leading-7 mb-5">
              Five-star Mediterranean hospitality on the Skanes coast, Monastir — home of the
              16,500 m² Royal Elyssa Thalasso & Spa, three restaurants and a 300 m private beach.
            </p>
            <span className="text-brand text-xs font-semibold tracking-wide">
              ★★★★★ Hotel & Thalasso Resort
            </span>
          </div>

          {/* Discover */}
          <div>
            <h4 className="text-white text-[0.95rem] font-semibold mb-5 tracking-wide">Discover</h4>
            <ul className="space-y-3 text-[0.85rem]">
              <li><a href="#" className="hover:text-brand transition-colors">Rooms & Suites</a></li>
              <li><a href="#" className="hover:text-brand transition-colors">Thalasso & Spa</a></li>
              <li><a href="#" className="hover:text-brand transition-colors">Restaurants & Bars</a></li>
              <li><a href="#" className="hover:text-brand transition-colors">Meetings & Events</a></li>
            </ul>
          </div>

          {/* Policy */}
          <div>
            <h4 className="text-white text-[0.95rem] font-semibold mb-5 tracking-wide">Resort Policy</h4>
            <ul className="space-y-3 text-[0.85rem]">
              <li><a href="#" className="hover:text-brand transition-colors">Check-in / Check-out</a></li>
              <li><a href="#" className="hover:text-brand transition-colors">Thalasso & Spa Access</a></li>
              <li><a href="#" className="hover:text-brand transition-colors">Cancellation Policy</a></li>
              <li><a href="#" className="hover:text-brand transition-colors">Meetings & Private Events</a></li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-white text-[0.95rem] font-semibold mb-5 tracking-wide">Contact Coordinates</h4>
            <ul className="space-y-4 text-[0.85rem]">
              <li className="flex gap-3 items-start">
                <MapPin size={16} className="text-brand shrink-0 mt-0.5" />
                <span>Route Touristique Skanes, BP 75<br />5060 Monastir, Tunisia</span>
              </li>
              <li className="flex gap-3 items-center">
                <Phone size={16} className="text-brand" />
                <span>+216 73 520 520</span>
              </li>
              <li className="flex gap-3 items-center">
                <Mail size={16} className="text-brand" />
                <span>booking.monastir@thalassa-hotels.com</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/5 pt-6">
          <p className="text-[0.68rem] text-text-dim leading-relaxed mb-4 max-w-3xl">
            Demonstration booking platform. Room rates, add-on prices, availability and ambassador rewards are indicative
            and do not constitute an official Royal Thalassa Monastir offer. For confirmed rates and policies, contact the hotel directly.
          </p>
          <div className="flex flex-col sm:flex-row justify-between items-center text-xs text-text-dim">
            <span>© {new Date().getFullYear()} Royal Thalassa Monastir. All rights reserved.</span>
            <span className="flex items-center gap-1">
              Crafted with <Heart size={10} className="text-danger" /> for Skanes Coastal Luxury.
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
export default Footer;
