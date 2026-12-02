import { cityPack } from '../state/city';
import { rtStatus } from '../state/realtime';

const fmt = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : 'not yet');

/** Data sources, disclaimer and contact (ODPT developer guideline section 3.1). */
export function About() {
  const pack = cityPack.value;
  const st = rtStatus.value;
  return (
    <>
      <div class="sheet-eyebrow">Data &amp; disclaimer</div>
      <h1>Where the data comes from</h1>

      {(st?.source === 'mta' || st?.source === 'tfl') && (
        <section class="about-block">
          {cityPack.value?.meta.id === 'london' ? <>
            <h2>London realtime data</h2>
            <p>Powered by <b>TfL Open Data</b>. Contains OS data © Crown copyright and database rights 2016 and Geomni UK Map data © and database rights 2019. Not endorsed by Transport for London.</p>
          </> : <>
            <h2>New York realtime data</h2>
            <p>Live train positions and arrival predictions come from the <b>Metropolitan Transportation Authority (MTA)</b> GTFS-realtime feeds. This app is not endorsed by or affiliated with the MTA. Predictions can change; check station displays.</p>
          </>}
        </section>
      )}
      {st?.source !== 'mta' && st?.source !== 'tfl' && <>
      <section class="about-block">
        <h2>Live trains, timetables and service status</h2>
        <p>The source of the public transportation data in this app is the <b>Public Transportation Open Data Center</b> (公共交通オープンデータセンター). It is based on data provided by the public transportation operators. <b>The accuracy and integrity of the data are not guaranteed.</b> Please do not contact the public transportation operators directly about the content of this app.</p>
        <p>
          {st?.contactEmail
            ? <>For questions about this app, contact <a href={`mailto:${st.contactEmail}`}>{st.contactEmail}</a>.</>
            : <span class="warn-text">Contact address not configured (set CONTACT_EMAIL on the server).</span>}
        </p>
        {st ? (
          <table class="mini feeds">
            <thead><tr><th>Operator</th><th>Live trains</th><th>Timetables</th><th>Status</th></tr></thead>
            <tbody>
              {st.feeds.map((f) => (
                <tr key={f.operator}>
                  <td><b>{f.operator}</b>{f.needsKey && <small> · needs ODPT key</small>}</td>
                  <td>{f.trains ? 'Yes' : '-'}</td>
                  <td>{f.timetable ? 'Yes' : '-'}</td>
                  <td>{f.alerts ? 'Yes' : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p class="muted">Realtime server not reachable: everything is simulated.</p>}
        <p class="muted small">Timetables and station data obtained {fmt(st?.staticFetchedAt)}, refreshed daily. Live positions are pushed as soon as they change and are never shown after they expire. Lines without live data use a simulation based on typical service intervals. English service-status texts for standard messages are written by us, not machine-translated; other messages are shown in the operator's original Japanese.</p>
      </section>
      </>}

      <section class="about-block">
        <h2>Map, stations and track</h2>
        <p>Rail network, roads, water and parks © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>, available under the Open Database License. Imported {pack?.network.generated}.</p>
      </section>

      <section class="about-block">
        <h2>3D buildings</h2>
        {pack?.footprints?.source === 'nyc'
          ? <p>Close-up buildings: footprints and roof heights from <a href="https://data.cityofnewyork.us/" target="_blank" rel="noreferrer">NYC Open Data</a> (Building Footprints, City of New York). Buildings far from the camera are generated for illustration.</p>
          : pack?.footprints
            ? <p>Close-up buildings: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> (ODbL), served as map tiles by <a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> / <a href="https://openmaptiles.org" target="_blank" rel="noreferrer">OpenMapTiles</a>. Heights come from OpenStreetMap tags where mapped and are estimated elsewhere. Buildings far from the camera are generated for illustration.</p>
            : <p>Close-up buildings: 3D city models from <a href="https://www.mlit.go.jp/plateau/" target="_blank" rel="noreferrer">Project PLATEAU</a> (Ministry of Land, Infrastructure, Transport and Tourism), processed for display (3D都市モデル（Project PLATEAU）国土交通省 を加工して作成). Buildings far from the camera are generated for illustration.</p>}
      </section>

      <section class="about-block">
        <h2>Prices and travel tips</h2>
        <p>Fares, prices and tips are approximate and written for first-time visitors. Always check with the operator before you travel.</p>
      </section>
    </>
  );
}
