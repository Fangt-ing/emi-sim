# EMI-Sim

Normalized three-dimensional electromagnetic field simulator based on an **EMI diagram**: one editable model combining conductive topology, spatial electric and magnetic fields, and electrically or materially defined element response. The current relational version implements wire-based field behaviour while preserving this separation for later element interaction and calibrated simulation.

Each source can use a remote return, treated as far away with zero separate field contribution, or an explicit editable return wire. Simulation participation and visual visibility are independent, so an element can be excluded from calculation or hidden without changing its calculated contribution.

## Project layout

<table>
  <thead>
    <tr>
      <th>Path</th>
      <th>Purpose</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>index.html</code></td>
      <td>Self-contained application; double-click to run.</td>
    </tr>
    <tr>
      <td><code>src/</code></td>
      <td>TypeScript, React, simulation engine, tests, and source HTML.</td>
    </tr>
    <tr>
      <td><code>config/</code></td>
      <td>Vite and TypeScript configuration.</td>
    </tr>
    <tr>
      <td><code>docs/</code></td>
      <td>Project plan, discussion record, and interface designs.</td>
    </tr>
  </tbody>
</table>
