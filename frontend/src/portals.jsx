import { useEffect, useId, useRef, useState } from 'react';
import L from 'leaflet';
import { Card } from '@/components/ui/card';
import QRCode from 'qrcode';
import 'leaflet/dist/leaflet.css';

function useData(api, path, interval) {
  const [state, setState] = useState({});
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!path) return;
    let active = true;
    let timeout;
    async function load() {
      try {
        const data = await api(path);
        if (active) setState({ path, data });
      } catch (error) {
        if (active) setState({ path, error: error.message });
      } finally {
        if (active && interval) timeout = setTimeout(load, interval);
      }
    }
    load();
    return () => { active = false; clearTimeout(timeout); };
  }, [api, path, version, interval]);
  return { ...(state.path === path ? state : {}), refresh: () => setVersion(value => value + 1) };
}

function Panel({ title, children }) {
  return <section className="panel"><h2>{title}</h2>{children}</section>;
}

function DataState({ result, children, empty = 'No records yet.' }) {
  if (result.error) return <p className="error" role="alert">{result.error} <button className="secondary" onClick={result.refresh}>Retry</button></p>;
  if (result.data === undefined) return <p role="status">Loading...</p>;
  if (Array.isArray(result.data) && !result.data.length) return <p>{empty}</p>;
  return children(result.data);
}

function Table({ result, columns, controls }) {
  return <DataState result={result}>{rows => <div className="table-wrap"><table>
    <thead><tr>{columns.map(([key, label]) => <th key={key} scope="col">{label}</th>)}
      {controls && <th scope="col">Actions</th>}</tr></thead>
    <tbody>{rows.map((row, index) => <tr key={row.id ?? index}>
      {columns.map(([key, , format]) => <td key={key}>{format ? format(row[key]) : row[key] ?? '-'}</td>)}
      {controls && <td>{controls(row)}</td>}
    </tr>)}</tbody>
  </table></div>}</DataState>;
}

function Submit({ children, label, run }) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  async function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setFeedback(null);
    try {
      const message = await run(values);
      setFeedback({ message: typeof message === 'string' ? message : 'Saved.' });
    } catch (error) {
      setFeedback({ message: error.message, error: true });
    } finally {
      setBusy(false);
    }
  }
  return <><form onSubmit={submit}>{children}<button disabled={busy}>{busy ? 'Saving...' : label}</button></form>
    {feedback && <p className={feedback.error ? 'error' : undefined} role={feedback.error ? 'alert' : 'status'}>{feedback.message}</p>}</>;
}

function Field({ label, ...props }) {
  return <label>{label}<input required {...props} /></label>;
}

function Select({ label, options, name, ...props }) {
  const labelId = useId();
  return <label><span id={labelId}>{label}</span><select aria-labelledby={labelId} name={name} required {...props}><option value="">Select {label.toLowerCase()}</option>
    {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>;
}

function Action({ label, run, confirm }) {
  return <Submit label={label} run={() => !confirm || window.confirm(confirm) ? run() : 'No changes made.'} />;
}

function Portal({ tabs }) {
  const [active, setActive] = useState(tabs[0][0]);
  return <><nav className="portal-nav" aria-label="Portal sections">{tabs.map(([label]) =>
    <button className="secondary" key={label} aria-pressed={active === label} onClick={() => setActive(label)}>{label}</button>
  )}</nav><div key={active}>{tabs.find(([label]) => label === active)?.[1]}</div></>;
}

const dateTime = value => value ? new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
}).format(new Date(value)) : '-';
const money = value => value == null ? '-' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(value / 100);
const options = (result, label) => (result.data || []).map(row => [row.id, label(row)]);
const windows = [['valid_from', 'From'], ['valid_until', 'Until'], ['status', 'Status']];

export function Profile({ api, profile, onSave }) {
  return <Panel title="Account details"><Submit label="Save profile" run={async fields => onSave(await api('/me', 'PATCH', fields))}>
    <Field label="Full name" name="displayName" maxLength={100} defaultValue={profile.displayName} />
    <Field label="Institution ID" name="institutionId" maxLength={60} defaultValue={profile.institutionId} required={false} />
  </Submit></Panel>;
}

function Applications({ api }) {
  const routes = useData(api, '/routes');
  const applications = useData(api, '/pass-applications');
  const [route, setRoute] = useState('');
  const stops = useData(api, route && '/routes/' + route + '/stops');
  return <>
    <Panel title="Apply for or renew a pass">
      <Submit label="Submit application" run={async fields => { await api('/pass-applications', 'POST', fields); applications.refresh(); }}>
        <Select label="Route" name="routeId" options={options(routes, row => row.code + ' / ' + row.name)}
          value={route} onChange={event => setRoute(event.target.value)} />
        <Select key={route} label="Stop" name="stopId" options={options(stops, row => row.name)} />
        <Field label="Valid from" name="validFrom" type="date" /><Field label="Valid until" name="validUntil" type="date" />
      </Submit>
      {(routes.error || stops.error) && <p className="error" role="alert">{routes.error || stops.error}</p>}
    </Panel>
    <Panel title="Application history"><Table result={applications} columns={[
      ['route', 'Route'], ['stop', 'Stop'], ...windows, ['fee_minor', 'Fee', money], ['review_reason', 'Review reason'],
    ]} /></Panel>
  </>;
}

function DigitalPasses({ api }) {
  const passes = useData(api, '/passes/me');
  const [qr, setQr] = useState(null);
  return <Panel title="Digital passes">
    <DataState result={passes}>{rows => <div className="cards">{rows.map(pass => <article key={pass.id} className="card">
      <h3>{pass.route}</h3><p>{pass.stop} / {pass.status}<br />{pass.valid_from} to {pass.valid_until}</p>
      {pass.status === 'ACTIVE' && <Action label="Show boarding QR" run={async () => {
        const { token } = await api('/passes/' + pass.id + '/token', 'POST');
        setQr({ id: pass.id, data: await QRCode.toDataURL(token, { width: 440 }) });
        return 'QR code ready.';
      }} />}
      {qr?.id === pass.id && <><img className="qr" alt="Boarding pass QR code" src={qr.data} />
        <a href={qr.data} download="boarding-pass.png">Download QR code</a></>}
    </article>)}</div>}</DataState>
  </Panel>;
}

function Attachment({ api, id, path, refresh }) {
  const [download, setDownload] = useState(null);
  if (id) return <>
    <Action label="Get private download" run={async () => {
      setDownload(await api('/documents/' + id));
      return 'Download available for 60 seconds.';
    }} />
    {download && <a href={download.url} referrerPolicy="no-referrer">Download document</a>}
  </>;
  if (!path) return null;
  return <Submit label="Upload document" run={async ({ file }) => {
    const body = new FormData();
    body.set('file', file);
    await api(path, 'POST', body);
    refresh();
  }}><Field type="file" label="PDF, JPEG or PNG up to 5 MB" name="file" accept="application/pdf,image/jpeg,image/png" /></Submit>;
}

function Payments({ api }) {
  const applications = useData(api, '/pass-applications');
  const payments = useData(api, '/payments');
  return <>
    <Panel title="Submit payment for verification">
      <Submit label="Submit payment reference" run={async fields => { await api('/payments', 'POST', fields); payments.refresh(); }}>
        <Select label="Application" name="applicationId" options={options(
          { data: applications.data?.filter(row => row.status === 'PAYMENT_PENDING') },
          row => row.route + ' / ' + money(row.fee_minor),
        )} />
        <Field label="Transaction reference" name="reference" maxLength={120} />
      </Submit>
    </Panel>
    <Panel title="Payment history"><Table result={payments} columns={[
      ['reference', 'Reference'], ['amount_minor', 'Amount', money], ['status', 'Status'], ['created_at', 'Submitted', dateTime],
    ]} controls={row => <Attachment api={api} id={row.document_id}
      path={row.status === 'SUBMITTED' ? '/payments/' + row.id + '/document' : null} refresh={payments.refresh} />} /></Panel>
  </>;
}

function Notifications({ api }) {
  return <Panel title="Notifications"><Table result={useData(api, '/notifications', 30000)}
    columns={[[ 'message', 'Message' ], ['created_at', 'Received', dateTime]]} /></Panel>;
}

function DriverRequest({ api }) {
  const request = useData(api, '/driver-request');
  return <Panel title="Driver onboarding">
    {request.data?.length === 0 && <Submit label="Request driver access" run={async fields => {
      await api('/driver-request', 'POST', fields); request.refresh();
    }}><Field label="Licence reference" name="licenceReference" maxLength={80} /></Submit>}
    {request.data?.length > 0 && <>
      <p>{request.data[0].approved_at ? 'Approved. Sign in again to enter the Driver portal.' : 'Awaiting administrator approval.'}</p>
      <Attachment api={api} id={request.data[0].document_id}
        path={request.data[0].approved_at ? null : '/driver-request/document'} refresh={request.refresh} />
    </>}
    {request.error && <p role="alert">{request.error}</p>}
  </Panel>;
}

function TravelHistory({ api }) {
  return <Panel title="Travel history"><Table result={useData(api, '/trips/history')}
    columns={[[ 'route', 'Route' ], ['direction', 'Direction'], ['scanned_at', 'Boarded', dateTime]]} /></Panel>;
}

export function Passenger({ api }) {
  return <Portal tabs={[
    ['Applications', <Applications api={api} />], ['Digital passes', <DigitalPasses api={api} />],
    ['Live tracking', <Tracking api={api} />], ['Payments', <Payments api={api} />],
    ['Travel history', <TravelHistory api={api} />], ['Notifications', <Notifications api={api} />],
    ['Driver onboarding', <DriverRequest api={api} />],
  ]} />;
}

function PositionMap({ point }) {
  const container = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  useEffect(() => {
    const instance = L.map(container.current).setView([point.latitude, point.longitude], 15);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(instance);
    marker.current = L.circleMarker([point.latitude, point.longitude], { radius: 10 }).addTo(instance);
    map.current = instance;
    return () => { instance.remove(); map.current = null; marker.current = null; };
  }, []);
  useEffect(() => {
    const coordinates = [point.latitude, point.longitude];
    marker.current?.setLatLng(coordinates);
    map.current?.panTo(coordinates);
  }, [point.latitude, point.longitude]);
  return <div className="map" ref={container} aria-label="Vehicle location map" />;
}

function TripPosition({ api, trip }) {
  const [connected, setConnected] = useState(false);
  const result = useData(api, '/trips/' + trip.id + '/location', connected ? 30000 : 10000);
  const refresh = useRef(result.refresh);
  refresh.current = result.refresh;
  useEffect(() => api.connectTracking(trip.id, () => refresh.current(), setConnected), [api, trip.id]);
  return <DataState result={result}>{point => point.latitude == null ? <p>Waiting for the driver to share a location.</p>
    : <><p role="status">{point.stale ? 'Last known position' : 'Location updated'} {dateTime(point.received_at)}</p>
      <PositionMap point={point} /></>}</DataState>;
}

function Tracking({ api }) {
  const trips = useData(api, '/trips', 15000);
  const [selection, select] = useState('');
  const active = trips.data?.filter(trip => trip.status === 'ACTIVE') || [];
  const trip = active.find(row => row.id === selection);
  return <Panel title="Live vehicle location">
    <DataState result={trips}>{() => active.length ? <Select label="Active trip" name="trip"
      options={options({ data: active }, row => row.route + ' / ' + row.registration)} value={trip?.id || ''}
      onChange={event => select(event.target.value)} /> : <p>No active trips.</p>}</DataState>
    {trip && <><p>Scheduled departure {dateTime(trip.scheduled_at)}</p><TripPosition key={trip.id} api={api} trip={trip} /></>}
  </Panel>;
}

function GpsSharing({ api, trip }) {
  const [sharing, setSharing] = useState(false);
  const [status, setStatus] = useState('');
  useEffect(() => {
    if (!sharing) return;
    let active = true;
    let lastSent = 0;
    const watch = navigator.geolocation.watchPosition(async point => {
      if (!active || Date.now() - lastSent < 10000) return;
      lastSent = Date.now();
      try {
        await api('/trips/' + trip + '/location', 'POST', {
          latitude: point.coords.latitude, longitude: point.coords.longitude, accuracy: point.coords.accuracy,
          recordedAt: new Date(point.timestamp).toISOString(),
        });
        if (active) setStatus('Position sent at ' + dateTime(new Date()));
      } catch (error) {
        if (active) setStatus(error.message);
      }
    }, error => { if (active) setStatus(error.message); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
    return () => { active = false; navigator.geolocation.clearWatch(watch); };
  }, [api, sharing, trip]);
  return <><button onClick={() => {
    if (!navigator.geolocation) { setStatus('Location requires a supported browser and HTTPS.'); return; }
    setStatus(sharing ? 'Sharing stopped.' : 'Waiting for GPS...');
    setSharing(!sharing);
  }}>{sharing ? 'Stop sharing location' : 'Share live location'}</button><p role="status">{status}</p></>;
}

function BoardingScanner({ api, trip, refresh }) {
  const id = 'scanner-' + useId().replace(/[^a-zA-Z0-9-]/g, '');
  const [camera, setCamera] = useState(false);
  const [status, setStatus] = useState('');
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  useEffect(() => {
    if (!camera) return;
    let disposed = false;
    let scanner;
    let opening;
    let scanning = false;
    import('html5-qrcode').then(({ Html5Qrcode, Html5QrcodeSupportedFormats }) => {
      if (disposed) return;
      scanner = new Html5Qrcode(id, { formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE], verbose: false });
      opening = scanner.start({ facingMode: 'environment' }, { fps: 8, qrbox: 220 }, async token => {
        if (disposed || scanning) return;
        scanning = true;
        setCamera(false);
        try {
          await api('/trips/' + trip + '/boarding', 'POST', { token });
          setStatus('Boarding recorded.');
          refreshRef.current();
        } catch (error) { setStatus(error.message); }
      }, () => {});
      return opening;
    }).catch(() => {
      if (!disposed) {
        setStatus('Camera unavailable. Check browser permissions or enter the boarding code.');
        setCamera(false);
      }
    });
    return () => {
      disposed = true;
      opening?.then(() => scanner.stop()).then(() => scanner.clear()).catch(() => {});
    };
  }, [api, camera, id, trip]);

  return <><button className="secondary" onClick={() => setCamera(!camera)}>{camera ? 'Close camera' : 'Open QR scanner'}</button>
    <div id={id} hidden={!camera} />
    {status && <p role="status">{status}</p>}
    <Submit label="Record boarding" run={async fields => {
      await api('/trips/' + trip + '/boarding', 'POST', fields); refresh(); return 'Boarding recorded.';
    }}><Field label="Boarding code" name="token" maxLength={72} autoComplete="off" /></Submit>
  </>;
}

const tripColumns = [['route', 'Route'], ['registration', 'Vehicle'], ['direction', 'Direction'],
  ['scheduled_at', 'Departure (IST)', dateTime], ['status', 'Status'], ['boarded', 'Boarded count']];

function ActiveDriverTrip({ api, trip, reload }) {
  const boarding = useData(api, '/trips/' + trip.id + '/boarding');
  return <Panel title={trip.route + ' / ' + trip.registration}>
    <p>Use trip controls and scan passes while the vehicle is stationary.</p>
    <GpsSharing api={api} trip={trip.id} />
    <BoardingScanner api={api} trip={trip.id} refresh={() => { boarding.refresh(); reload(); }} />
    <Table result={boarding} columns={[[ 'passenger', 'Passenger' ], ['scanned_at', 'Boarded', dateTime]]} />
    <Action label="End trip" confirm="End this trip and stop location sharing?" run={async () => {
      await api('/trips/' + trip.id + '/end', 'POST'); reload();
    }} />
  </Panel>;
}

function DriverTrips({ api }) {
  const trips = useData(api, '/trips');
  return <><Panel title="Assigned trips">
    <DataState result={trips}>{rows => <div className="cards">{rows.map(trip =>
      <Card key={trip.id}>
        <h3>{trip.route}</h3>
        <p>{trip.registration} / {trip.direction === 'PICKUP' ? 'Pickup' : 'Drop-off'}<br />
          {dateTime(trip.scheduled_at)} IST<br />{trip.status} / {trip.boarded} boarded</p>
        {trip.status === 'SCHEDULED' && <Action label="Start trip" run={async () => {
          await api('/trips/' + trip.id + '/start', 'POST'); trips.refresh();
        }} />}
      </Card>
    )}</div>}</DataState>
  </Panel>
    {trips.data?.filter(row => row.status === 'ACTIVE').map(trip =>
      <ActiveDriverTrip key={trip.id} api={api} trip={trip} reload={trips.refresh} />)}
  </>;
}

export function Driver({ api }) {
  return <Portal tabs={[[ 'Trips and boarding', <DriverTrips api={api} /> ], ['Notifications', <Notifications api={api} />]]} />;
}
function Fleet({ api }) {
  const routes = useData(api, '/admin/routes');
  const vehicles = useData(api, '/admin/vehicles');
  const [route, setRoute] = useState('');
  const stops = useData(api, route && '/routes/' + route + '/stops');
  return <>
    <Panel title="Routes and stops">
      <Submit label="Create route" run={async fields => { await api('/admin/routes', 'POST', fields); routes.refresh(); }}>
        <Field label="Route code" name="code" maxLength={20} /><Field label="Route name" name="name" maxLength={100} />
      </Submit>
      <Table result={routes} columns={[[ 'code', 'Code' ], ['name', 'Route'], ['active', 'Available', value => value ? 'Yes' : 'No']]}
        controls={row => <Action label={row.active ? 'Deactivate' : 'Activate'} confirm="Change route availability?" run={async () => {
          await api('/admin/routes/' + row.id, 'PATCH', { ...row, active: !row.active }); routes.refresh(); stops.refresh();
        }} />} />
      <h3>Stops</h3>
      <Select label="Route for stops" name="route" options={options(routes, row => row.name)}
        value={route} onChange={event => setRoute(event.target.value)} />
      {route && <><Submit label="Add stop" run={async fields => {
        await api('/admin/routes/' + route + '/stops', 'POST', {
          ...fields, sequence: Number(fields.sequence), pickup: fields.pickup || null, dropoff: fields.dropoff || null,
        });
        stops.refresh();
      }}>
        <Field label="Stop name" name="name" maxLength={100} /><Field label="Order" name="sequence" min={1} type="number" />
        <Field label="Pickup (IST)" name="pickup" type="time" required={false} />
        <Field label="Drop-off (IST)" name="dropoff" type="time" required={false} />
      </Submit><Table result={stops} columns={[[ 'sequence', 'Order' ], ['name', 'Stop'], ['pickup', 'Pickup'], ['dropoff', 'Drop-off']]} /></>}
    </Panel>
    <Panel title="Vehicles">
      <Submit label="Add vehicle" run={async fields => {
        await api('/admin/vehicles', 'POST', { ...fields, capacity: Number(fields.capacity) }); vehicles.refresh();
      }}>
        <Field label="Registration" name="registration" maxLength={30} /><Field label="Capacity" name="capacity" type="number" min={1} max={200} />
      </Submit>
      <Table result={vehicles} columns={[[ 'registration', 'Registration' ], ['capacity', 'Capacity'],
        ['active', 'Available', value => value ? 'Yes' : 'No']]}
        controls={row => <Action label={row.active ? 'Deactivate' : 'Activate'} confirm="Change vehicle availability?" run={async () => {
          await api('/admin/vehicles/' + row.id, 'PATCH', { ...row, active: !row.active }); vehicles.refresh();
        }} />} />
    </Panel>
  </>;
}

function Accounts({ api }) {
  const accounts = useData(api, '/admin/accounts');
  const drivers = useData(api, '/admin/drivers');
  return <>
    <Panel title="Driver requests"><Table result={drivers} columns={[
      ['display_name', 'Name'], ['licence_reference', 'Licence reference'], ['approved_at', 'Approved', dateTime],
    ]} controls={row => <><Attachment api={api} id={row.document_id} />{!row.approved_at && row.enabled && <Action label="Approve driver" confirm="Grant this account driver access?"
      run={async () => { await api('/admin/drivers/' + row.id + '/approve', 'POST'); accounts.refresh(); drivers.refresh(); }} />}</>
    } /></Panel>
    <Panel title="Accounts"><Table result={accounts} columns={[
      ['display_name', 'Name'], ['institution_id', 'Institution ID'], ['role', 'Role'], ['enabled', 'Access', value => value ? 'Enabled' : 'Suspended'],
    ]} controls={row => row.role !== 'ADMIN' && <Action label={row.enabled ? 'Suspend' : 'Enable'} confirm="Change account access?"
      run={async () => {
        await api('/admin/accounts/' + row.id + '/' + (row.enabled ? 'suspend' : 'enable'), 'POST');
        accounts.refresh(); drivers.refresh();
      }} />
    } /></Panel>
  </>;
}

function Schedule({ api }) {
  const trips = useData(api, '/trips', 15000);
  const routes = useData(api, '/routes');
  const vehicles = useData(api, '/admin/vehicles');
  const drivers = useData(api, '/admin/drivers');
  const [roster, setRoster] = useState(null);
  const boardings = useData(api, roster && '/trips/' + roster.id + '/boarding');
  return <>
    <Panel title="Schedule a trip">
      <Submit label="Schedule trip" run={async fields => {
        await api('/admin/trips', 'POST', { ...fields, scheduledAt: fields.scheduledAt + ':00+05:30', plannedEnd: fields.plannedEnd + ':00+05:30' }); trips.refresh();
      }}>
        <Select label="Route" name="routeId" options={options(routes, row => row.name)} />
        <Select label="Vehicle" name="vehicleId" options={options({ data: vehicles.data?.filter(row => row.active) }, row => row.registration)} />
        <Select label="Driver" name="driverId" options={options({ data: drivers.data?.filter(row => row.enabled && row.approved_at) }, row => row.display_name || row.id)} />
        <Select label="Direction" name="direction" options={[[ 'PICKUP', 'Pickup' ], ['DROPOFF', 'Drop-off']]} />
        <Field label="Scheduled departure (IST)" name="scheduledAt" type="datetime-local" />
        <Field label="Planned arrival (IST)" name="plannedEnd" type="datetime-local" />
      </Submit>
    </Panel>
    <Panel title="Trip monitor"><Table result={trips} columns={tripColumns} controls={row =>
      <div className="actions"><button className="secondary" onClick={() => setRoster(row)}>Boarding records</button>
        {row.status === 'SCHEDULED' && <Action label="Cancel trip" confirm="Cancel this scheduled trip?" run={async () => {
          await api('/admin/trips/' + row.id + '/cancel', 'POST'); trips.refresh();
        }} />}
        {row.status === 'ACTIVE' && <Action label="End active trip" confirm="End the active trip and stop its live tracking?"
          run={async () => { await api('/admin/trips/' + row.id + '/end', 'POST'); trips.refresh(); }} />}
      </div>
    } /></Panel>
    {roster && <Panel title={'Boarding records / ' + roster.route}><Table result={boardings}
      columns={[[ 'passenger', 'Passenger' ], ['scanned_at', 'Boarded', dateTime]]} /></Panel>}
  </>;
}

function Review({ api }) {
  const applications = useData(api, '/admin/applications');
  const payments = useData(api, '/admin/payments');
  const passes = useData(api, '/admin/passes');
  const [application, choose] = useState(null);
  function refresh() { applications.refresh(); payments.refresh(); passes.refresh(); }
  return <>
    <Panel title="Review applications">
      {application && <div className="card" key={application.id}>
        <h3>{application.passenger || 'Passenger'} / {application.route}</h3>
        <Submit label="Approve application" run={async fields => {
          await api('/admin/applications/' + application.id + '/approve', 'POST', { feeMinor: Number(fields.feeMinor) });
          choose(null); refresh();
        }}><Field label="Fee in paise, or 0 for a waiver" name="feeMinor" type="number" min={0} max={2147483647} /></Submit>
        <Submit label="Reject application" run={async fields => {
          await api('/admin/applications/' + application.id + '/reject', 'POST', fields); choose(null); refresh();
        }}><Field label="Rejection reason" name="reason" maxLength={300} /></Submit>
      </div>}
      <Table result={applications} columns={[
        ['passenger', 'Passenger'], ['route', 'Route'], ['stop', 'Stop'], ...windows, ['fee_minor', 'Fee', money],
      ]} controls={row => row.status === 'SUBMITTED' && <button onClick={() => choose(row)}>Review</button>} />
    </Panel>
    <Panel title="Manual payment verification"><Table result={payments} columns={[
      ['reference', 'Reference'], ['amount_minor', 'Amount', money], ['status', 'Status'], ['created_at', 'Submitted', dateTime],
    ]} controls={row => <><Attachment api={api} id={row.document_id} />{row.status === 'SUBMITTED' && <div className="actions">{[ ['verify', 'Verify'], ['reject', 'Reject'] ].map(([decision, label]) =>
      <Action key={decision} label={label} confirm={label + ' this payment?'}
        run={async () => { await api('/admin/payments/' + row.id + '/' + decision, 'POST'); refresh(); }} />)}</div>}</>} /></Panel>
    <Panel title="Issued passes"><Table result={passes} columns={[
      ['passenger', 'Passenger'], ['route', 'Route'], ...windows,
    ]} controls={row => row.status === 'ACTIVE' && <Action label="Suspend pass" confirm="Suspend access for this pass?"
      run={async () => { await api('/admin/passes/' + row.id + '/suspend', 'POST'); passes.refresh(); }} />} /></Panel>
  </>;
}

function Reports({ api }) {
  const [filters, setFilters] = useState('');
  const report = useData(api, '/admin/reports' + filters);
  const audit = useData(api, '/admin/audit');
  const fields = [['active_trips', 'Active trips'], ['boardings', 'Boardings'], ['pending_applications', 'Pending applications'],
    ['revenue_minor', 'Verified payment total', money]];
  function exportReport(values) {
    const blob = new Blob([fields.map(([key, label]) => label + ',' + Number(values[key])).join('\r\n') + '\r\n'], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'transport-summary.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <>
    <Panel title="Transport overview">
      <Submit label="Apply date filter" run={fields => {
        const query = new URLSearchParams(Object.entries(fields).filter(([, value]) => value));
        setFilters(query.size ? '?' + query.toString() : '');
        return 'Date filter updated.';
      }}>
        <Field label="From (IST)" name="from" type="date" required={false} />
        <Field label="Through (IST)" name="until" type="date" required={false} />
      </Submit>
      <DataState result={report}>{values => <>
      <div className="cards">{fields.map(([key, label, format]) => <Card key={key}>
        <h3>{label}</h3><p>{format ? format(values[key]) : values[key]}</p>
      </Card>)}</div><button className="secondary" onClick={() => exportReport(values)}>Export summary CSV (revenue in paise)</button>
    </>}</DataState></Panel>
    <Panel title="Audit log"><Table result={audit} columns={[
      ['action', 'Action'], ['actor', 'Actor ID'], ['entity_id', 'Record ID'], ['created_at', 'Time (IST)', dateTime],
    ]} /></Panel>
  </>;
}

function Announcements({ api }) {
  return <Panel title="Send an in-app announcement">
    <Submit label="Send announcement" run={async fields => {
      if (!window.confirm('Send this announcement to the selected audience?')) return 'Announcement cancelled.';
      const { recipients } = await api('/admin/announcements', 'POST', fields);
      return 'Announcement sent to ' + recipients + ' accounts.';
    }}>
      <Select label="Audience" name="audience" options={[[ 'ALL', 'All active accounts' ], ['PASSENGER', 'Passengers'], ['DRIVER', 'Drivers']]} />
      <Field label="Message" name="message" maxLength={300} />
    </Submit>
  </Panel>;
}

export function Admin({ api }) {
  return <Portal tabs={[
    ['Reports', <Reports api={api} />], ['Fleet and routes', <Fleet api={api} />], ['Accounts', <Accounts api={api} />],
    ['Trips', <Schedule api={api} />], ['Applications and payments', <Review api={api} />], ['Live fleet', <Tracking api={api} />], ['Announcements', <Announcements api={api} />],
  ]} />;
}
