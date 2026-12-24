import { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Link, usePathname } from 'expo-router';
import { type DashboardProps } from './desktop-transit';
import { useHydrated } from './transit';
import { useTranslation } from '@/utils/i18n';
import { hydrateSession, sessionStore } from '@/utils/session';
import './desktop-transit.css';

const navLinks = [
  ['/home', 'Local Buses'],
  ['/intercity', 'Bus Booking'],
  ['/trips', 'My trips'],
  ['/bookings', 'Bookings'],
  ['/wallet', 'Wallet'],
] as const;

export function DesktopNav() {
  const path = usePathname();
  const hydrated = useHydrated();
  const { t } = useTranslation();
  const [session, setSession] = useState(sessionStore.getSession());

  useEffect(() => {
    void hydrateSession().then(setSession);
    return sessionStore.subscribe(() => setSession(sessionStore.getSession()));
  }, []);

  const isChooser = path === '/choose';
  const roles = hydrated && session.isAuthenticated ? session.user?.roles ?? [] : [];
  const isAgencyOnly = roles.includes('AGENCY') && !roles.includes('ADMIN');
  const isAdmin = roles.includes('ADMIN');
  const accountHref = hydrated && session.isAuthenticated ? '/profile' : '/login';
  const accountLabel =
    hydrated && session.isAuthenticated && session.user?.fullName
      ? session.user.fullName.split(' ')[0]
      : t('Account');

  return (
    <header className="loop-bar">
      <div className="loop-bar-inner">
        <Link href={isAdmin ? '/admin' : isAgencyOnly ? '/agency' : '/choose'} className="loop-brand" aria-label={t('Loop home')}>
          <span className="loop-mark">∞</span>Loop
        </Link>
        {!isChooser && (
          <nav aria-label={t('Main navigation')}>
            {isAdmin ? (
              <Link href="/admin" aria-current={path === '/admin' ? 'page' : undefined} className={path === '/admin' ? 'selected' : ''}>
                {t('Admin Console')}
              </Link>
            ) : isAgencyOnly ? (
              <Link href="/agency" aria-current={path === '/agency' ? 'page' : undefined} className={path === '/agency' ? 'selected' : ''}>
                {t('Agency Workspace')}
              </Link>
            ) : (
              navLinks.map(([href, label]) => {
                const active =
                  href === '/home'
                    ? path === '/home' ||
                      path === '/search' ||
                      path === '/trip-planner' ||
                      path.startsWith('/bus/') ||
                      path === '/digital-twin'
                    : href === '/intercity'
                      ? path === '/intercity' || path.startsWith('/intercity/')
                      : path === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    className={active ? 'selected' : ''}
                  >
                    {t(label)}
                  </Link>
                );
              })
            )}
          </nav>
        )}
        <Link href={accountHref} className="loop-account">
          <Feather name="user" size={16} /> {accountLabel}
        </Link>
      </div>
    </header>
  );
}

function NetworkDiagram() {
  const { t } = useTranslation();
  return <svg className="loop-diagram" viewBox="0 0 640 320" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><pattern id="blocks" width="66" height="47" patternTransform="rotate(-23)" patternUnits="userSpaceOnUse">
      <rect x="3" y="3" width="38" height="22" rx="3" fill="#214545"/><rect x="44" y="3" width="19" height="22" rx="3" fill="#214545"/>
      <rect x="3" y="28" width="60" height="16" rx="3" fill="#214545"/>
    </pattern></defs>
    <rect width="640" height="320" fill="#163a3c"/><rect width="640" height="320" fill="url(#blocks)"/>
    <path d="M-20 90 Q110 150 195 83 T385 53 T670 -10 M-30 243 L152 184 L279 212 L668 77" fill="none" stroke="#355550" strokeWidth="9"/>
    <path d="M-25 254 Q125 267 181 295 T410 292 T680 261" fill="none" stroke="#296064" strokeWidth="18"/>
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M-10 270 L147 113 Q153 107 163 107 H308 L389 26 V-10" stroke="#74bac1" strokeWidth="5"/>
      <path d="M-15 177 H142 Q151 177 158 184 L204 230 H390 L498 122 H661" stroke="#dfa86d" strokeWidth="5"/>
      <path d="M67 340 V261 L175 153 H267 L313 107 H432 L500 39 H660" stroke="#c2ef8d" strokeWidth="7"/>
    </g>
    {[[125,203],[175,153],[267,153],[313,107],[432,107],[500,39],[204,230],[390,230],[498,122],[237,107],[358,57]].map(([x,y])=>
      <circle key={x+','+y} cx={x} cy={y} r="5" fill="#f4f3da" stroke="#193d3c" strokeWidth="2.5"/>)}
    <g fill="#fbffef" fontSize="13" fontWeight="600" stroke="#173736" strokeWidth="4" paintOrder="stroke">
      <text x="175" y="143">{t('Town Hall')}</text><text x="319" y="95">{t('Gandhipuram Bus Stand')}</text>
      <text x="405" y="153">{t('Peelamedu Bus Stop')}</text><text x="204" y="251">{t('Ukkadam')}</text>
    </g>
  </svg>;
}

export function DesktopDashboard({ planner, intercity, buses, destination, onBus, onSafety, onMenu }: DashboardProps) {
  const [expanded, setExpanded] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const { t } = useTranslation();
  const services = buses.filter(bus => bus && bus.route != null);
  const visible = expanded ? services : services.slice(0, 5);
  return <main className="loop-dashboard"><div className="loop-content">
    <div className="loop-heading"><div><div className="loop-meta-row"><Link href="/choose" className="loop-home-crumb"><Feather name="arrow-left" size={14}/> {t('Loop Home')}</Link><span className="loop-place"><Feather name="map-pin" size={14}/> {t('Coimbatore, Tamil Nadu')}</span></div>
      <h1>{t('Transit overview')}</h1></div><button className="loop-icon-btn" onClick={onMenu} aria-label={t('Open menu')}><Feather name="menu" size={20}/></button></div>
    <div className="loop-hero"><section className="loop-planner"><h2>{t('Plan a journey')}</h2>{planner}</section>
      <section className="loop-map"><NetworkDiagram/><div className="loop-map-caption"><div><span>{t('Coimbatore, Tamil Nadu')}</span><h2>{t('City network')}</h2></div>
      <Link href="/digital-twin" className="loop-map-link">{t('Open map')} <Feather name="arrow-up-right" size={15}/></Link></div></section>
    </div>
    {intercity && <div className="loop-outside-wrap">{intercity}</div>}
    <div className="loop-lower"><section className="loop-board"><div className="loop-section-title"><h2>{destination ? `${t('Buses to')} ${destination}` : t('Nearby buses')}</h2><span>{services.length} {t('services')}</span></div>
      <table><thead><tr><th>{t('Route')}</th><th>{t('Journey')}</th><th>{t('Time')}</th><th>{t('Status')}</th><th><span className="loop-sr">{t('Details')}</span></th></tr></thead>
      <tbody>{visible.map(bus=><tr key={bus.id} onClick={()=>onBus(bus)}><td><b className="loop-route">{bus.route}</b></td>
      <td><button className="loop-journey" onClick={e=>{e.stopPropagation();onBus(bus);}}>{bus.title} <span>→</span> {bus.destination}</button>{bus.via && <small>{t('via')} {bus.via}</small>}</td>
      <td>{t(bus.time || '')}</td><td><span className={'loop-status '+(bus.status === 'Delayed' ? 'late' : '')}>{t(bus.status || 'Unknown')}</span></td><td>›</td></tr>)}</tbody></table>
      {!services.length && <p>{t('No buses found for this stop.')}</p>}
      {services.length > 5 && <button className="loop-more" onClick={()=>setExpanded(!expanded)}>{expanded ? t('Show fewer buses') : `${t('View all')} ${services.length} ${t('buses')}`} <Feather name={expanded ? 'chevron-up':'chevron-down'} size={15}/></button>}
    </section><aside className="loop-tools"><h2>{t('Travel tools')}</h2>
      {([['/bus/live','navigation','Live tracking'],['/trip-planner','map','Trip planner'],['/bookings','bookmark','My tickets'],['/wallet','credit-card','Wallet']] as const).map(([href,icon,label])=>
      <Link key={href} href={href} className="loop-tool"><i><Feather name={icon} size={17}/></i>{t(label)}<b>↗</b></Link>)}
      <button onClick={() => setAlertsOpen(!alertsOpen)} aria-expanded={alertsOpen} className="loop-tool"><i><Feather name="bell" size={17}/></i>{t('Service alerts')}<b>{alertsOpen ? '-' : '+'}</b></button>
      {alertsOpen && <p className="loop-alert-message">{t('No service alerts to display.')}</p>}
      <button onClick={onSafety} className="loop-tool safety"><i><Feather name="shield" size={17}/></i>{t('Emergency SOS')}<b>›</b></button>
    </aside></div>
  </div></main>;
}
