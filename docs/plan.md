# EMI-Sim Project Plan

> Status: discussion draft  
> Primary mode: relational and normalized  
> Future mode: optional calibrated numerical representation

## 1. Project objective

Create an interactive **EMI diagram**: a spatial, editable representation of conductive topology, physical elements, normalized electromagnetic sources, fields, and interactions. The diagram shall show the simultaneous relative electric and magnetic field response as sources, element properties, connections, and geometry change.

The first version is intended to communicate relationships—direction, relative strength, interference, cancellation, and time variation—not engineering-grade values in SI units.

## 2. Scope boundary

<table>
  <thead>
    <tr>
      <th>ID</th>
      <th>Included in the relational version</th>
      <th>Deferred</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>S-01</td>
      <td>Multiple editable wire paths in 3D</td>
      <td>Detailed conductor construction and manufacturing geometry</td>
    </tr>
    <tr>
      <td>S-02</td>
      <td>Normalized steady push/pull sources and repeating directional pulse patterns</td>
      <td>Calibrated voltage, current, frequency, and material units</td>
    </tr>
    <tr>
      <td>S-03</td>
      <td>Interactive relative electric and magnetic field response with adjustable normalized progression along each wire</td>
      <td>Calibrated propagation velocity, transmission-line reflections, radiation, and full-wave behaviour</td>
    </tr>
    <tr>
      <td>S-04</td>
      <td>Vector addition, interference, and cancellation</td>
      <td>Engineering error bounds and compliance calculations</td>
    </tr>
    <tr>
      <td>S-05</td>
      <td>Wire-generated fields only in the initial version</td>
      <td>Iron rods and all magnetic-material response</td>
    </tr>
    <tr>
      <td>S-06</td>
      <td>Evenly spaced normalized field loops with relative strength encoded by loop diameter</td>
      <td>Absolute values in V/m, A/m, and T</td>
    </tr>
  </tbody>
</table>

## 3. Relational simulation design

### 3.1 Normalized quantities

The simulation shall use independent dimensionless quantities:

1. \(L^*\): normalized length.
2. \(\tau\): normalized simulation time.
3. \(E_s^*\): normalized terminal E-source level.
4. \(\mathbf{E}^*\): resultant relative electric-field vector.
5. \(B^*\): relative magnetic-flux-density vector.
6. \(v_p^*\): normalized source-state propagation speed along a wire.
7. \(q\): playback-rate multiplier relating normalized time to display time.

The selected input is an **E source** attached to a wire terminal. The notation \(E_s^*\) distinguishes a source setting from the resulting spatial field \(\mathbf{E}^*\). Multiple E sources may exist in one scene.

The magnetic display should use \(B^*\), not \(M^*\). In established terminology, \(B\) is magnetic flux density, \(H\) is magnetic field strength, and \(M\) is material magnetization. The normalized mode keeps these meanings while omitting SI calibration.

#### 3.1.1 Unit-length wire editing

Adjacent wire control points are constrained to exactly \(1L^*\). Extending a wire inserts complete unit-length spans toward the requested position. Moving an existing endpoint snaps it to the unit sphere around its fixed neighbour. Moving an interior point snaps it to the nearest position that is one unit from both fixed neighbours. A complete-wire move applies one rigid translation to all its points. Adding and deleting points also reapply the unit-length constraint.

### 3.2 EMI diagram system

The EMI diagram is one coordinated model with three deliberately separated systems:

Its conductive topology follows the single-line-diagram principle: one diagram line represents one electrical path or connection. Unlike a conventional schematic line, each ordinary EMI-diagram line also owns editable 3D geometry, so changing its spatial shape changes the field geometry without implicitly changing its electrical connection.

<table>
  <thead>
    <tr>
      <th>System</th>
      <th>Responsibility</th>
      <th>Initial relational scope</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Conductive topology</td>
      <td>Defines source-return pairs, terminals, junctions, conductive paths, inserted elements, and conducted reachability.</td>
      <td>Determines where the propagated normalized source state and its current proxy can travel through connected wires and electrically active elements.</td>
    </tr>
    <tr>
      <td>Spatial electromagnetic field</td>
      <td>Uses the editable 3D geometry and electrical state to determine where relative \(\mathbf{E}^*\) and \(\mathbf{B}^*\) exist, overlap, reinforce, or cancel.</td>
      <td>Calculates wire-generated fields. Spatial coupling to passive objects remains deferred.</td>
    </tr>
    <tr>
      <td>Element response</td>
      <td>Uses the electrical and material properties of a reached element to determine its internal state, output state, and any secondary field contribution.</td>
      <td>Defines the architectural interface. Detailed passive, magnetic-material, and volumetric responses remain deferred.</td>
    </tr>
  </tbody>
</table>

Conductive topology and spatial reachability are related but are not the same rule. Topology determines whether excitation can reach an element through connected conductive paths. Geometry and field propagation determine whether an electromagnetic field can reach a disconnected element through space. Element properties determine the response after either form of coupling reaches it.

The topology shall be anchored to physical diagram objects:

1. Every ordinary topology node is a terminal or junction on a wire or electrically active object.
2. Every conductive topology edge owns an editable 3D path or belongs to an electrically active object with defined terminals.
3. Reshaping or moving a connected path changes its geometry without changing its electrical connection.
4. Joining or disconnecting terminals changes the topology.
5. Inserting an object into a path replaces one connection with wire–object–wire connectivity; attaching an object as a branch creates a junction.
6. An electrically active object defines terminals, an external 3D shape, and an internal conductive path or transfer rule. The normalized electrical state therefore exists across both connected lines and connected objects.
7. Complex conductive objects may initially use one or more invisible internal centreline paths. A later numerical mode may replace these paths with volumetric material meshes without changing the diagram topology.

#### 3.2.1 Source-return and ground/reference model

Every E source is represented by a paired boundary:

1. The **source terminal** applies the normalized excitation.
2. The **return terminal** completes the electrical topology and may be designated as ground/reference.
3. The pair has instantaneous polarity determined by the active steady or pulse-pattern state; it is not permanently defined as one positive and one negative charge.

The EMI diagram supports two return representations:

1. **Explicit return conductor:** a normal, editable 3D conductive path. Its simulation participation and visibility are controlled independently. With Simulation on and Visual off, its geometry is hidden while its field contribution remains active.
2. **Implicit remote return:** a topology-only connection treated as sufficiently far away that its separate field contribution to the displayed system is zero. It has no editable spatial geometry.

The imaginary ground/reference marker represents the implicit remote-return mode. The source matrix may instead assign another editable wire as the explicit return and select the endpoint at which the return state enters that wire.

Every wire and source has two independent states. **Simulation off** excludes it from field calculation while retaining it in the project so it can be switched back on. **Visual off** hides only its rendered object or terminal marker; it remains electrically active and its field remains visible when the relevant field layer is enabled.

### 3.3 Source and time model

Each E source has a source function:

\[
E_{s,i}^*(\tau)
\]

1. Every E source is fixed to a terminal on a wire or electrically active element.
2. Every source has a paired return terminal; another independent E source may also be attached to any compatible terminal when explicitly placed.
3. Multiple E sources may be defined across the scene.
4. Source-state propagation is derived from the source terminal and travels through reachable conductive paths and electrically active elements toward the paired return boundary. The current implementation applies this rule to one wire from its attached endpoint to the opposite endpoint.
5. Electron action is independently defined as **push** or **pull**:
   - Push drives electron drift away from the source terminal through the conductive topology toward the return boundary.
   - Pull drives electron drift from the return direction toward the source terminal.
6. Because electrons have negative charge, the conventional \(\mathbf{E}^*\) and current directions are opposite to the electron-drift direction.
7. A steady source applies one continuous push or pull action.
8. A pulse-pattern source repeats a configured number of push and pull slots.
9. Pulse shape is either a sine lobe or a square segment.
10. Changing source mode, action, pattern, shape, timing, or level shall update the displayed result without rebuilding unchanged geometry.

The initial user-facing model therefore does not need a separate AC source type. It uses:

1. **Steady mode:** continuous push or continuous pull.
2. **Pulse-pattern mode:** a repeating sequence defined by push count \(N_\text{push}\), pull count \(N_\text{pull}\), shape, push level, pull level, frequency, and phase.

The frequency \(f^*\) is the repetition frequency of the complete push/pull pattern, and \(T^*=1/f^*\) is its period. The pattern contains

\[
N=N_\text{push}+N_\text{pull}
\]

equal-duration slots unless a later design introduces explicit slot durations. Push slots occur first, followed by pull slots, and the complete pattern then repeats.

For a sine-lobe shape, each slot starts and ends at zero and follows a half-sine magnitude. For a square shape, each slot holds constant magnitude. Push and pull levels are independently editable. For either initial shape, the pattern is zero-mean when

\[
N_\text{push}E_\text{push}^*
=
N_\text{pull}E_\text{pull}^*
\]

With equal push and pull levels:

1. A \(1:1\) sine-lobe pattern forms a conventional sinusoidal alternating waveform, apart from selectable phase.
2. A \(1:1\) square pattern forms a symmetric bipolar square wave.
3. A \(2:1\) pattern repeats push, push, pull. It has a nonzero average and therefore represents an alternating component with a DC bias, not zero-mean AC.

The terms push and pull refer to electron motion. The E-field and conventional-current arrows shown by the simulator point in the opposite direction.

Normalized time controls waveform evolution. A source-state change progresses visibly from its attached endpoint toward the opposite endpoint. For source \(i\), let \(d_i^*(s)\) be the path distance from its terminal to wire position \(s\). Its local signed contribution is evaluated at retarded normalized time:

\[
e_i^*(s,\tau)
=
E_{s,i}^*\left(\tau-\frac{d_i^*(s)}{v_p^*}\right)
\]

The source function returns zero before activation. The normalized propagation speed \(v_p^*>0\) is adjustable and changes arrival time, phase relationships, and interference. The playback multiplier \(q>0\) changes how quickly \(\tau\) advances on screen but does not change the calculated state at a given \(\tau\).

For a steady source, the active region grows along the wire. After the change reaches the opposite endpoint, the wire is in steady state and its \(\mathbf{E}^*\) no longer changes while the source remains unchanged. Repeating pulse-pattern sources continue evolving after the complete wire has been reached.

### 3.4 Field contribution model

Each wire produces a relative vector-field contribution determined by:

1. Wire path and direction.
2. Distance from the wire.
3. Relative E-source magnitude and direction.
4. Simulation-time value \(\tau\).

For a linear baseline model, the total field is:

\[
\mathbf{F}_{\mathrm{total}}^*
=
\sum_i e_i^*(s,\tau)\,\mathbf{F}_i^*
\]

This provides deterministic interference and cancellation without requiring absolute units. The magnetic relationship should follow the direction and relative-distance behaviour of the Biot-Savart law, with its dimensional constant removed or normalized.

The wire has a circular cross-section with normalized radius \(a^*\). The selected near-wire model is a finite-radius analytical model with a uniform normalized current distribution:

\[
B_{\mathrm{local}}^*=
\begin{cases}
e_i^*(s,\tau)\dfrac{r^*}{a^{*2}}, & r^*<a^*\\[6pt]
e_i^*(s,\tau)\dfrac{1}{r^*}, & r^*\ge a^*
\end{cases}
\]

Here \(r^*\) is the shortest normalized distance from the field sample to the local wire centreline, and \(e_i^*(s,\tau)\) is the propagated source contribution that has reached that wire position. The rule makes the field zero at the centre, continuous at the circular surface, and decreasing outside the wire without a centreline singularity. It defines the local cross-section behaviour; the complete field still follows the full 3D wire path and sums the contributions from all wire segments.

The simplified model uses the propagated E-source state as a proxy for conductor current. Therefore, \(\mathbf{B}^*\) builds progressively as the source state advances, but a completed steady DC state retains a static \(\mathbf{B}^*\). A changing electric field can also produce magnetic field through the displacement-current term, but changing \(\mathbf{E}\) is not required for a steady conductor current to maintain a static magnetic field.

The direction of every \(\mathbf{B}^*\) contribution follows conventional current, which is opposite to the selected electron push/pull direction.

### 3.5 Selected electric-field model: E-A

The first electric-field model is the terminal model.

1. An E source is placed on and remains attached to a selected wire or element terminal as one side of a source-return pair.
2. Each source defines normalized level, electron action or push/pull pattern, shape, and time behaviour.
3. A conductive path or electrically active element may have source-return boundaries at its terminals and may receive contributions from other sources through connected topology.
4. Every source progresses independently through each reachable conductive path and active element; contributions that have reached the same position are added as vectors.
5. \(\mathbf{E}^*\) is confined to connected conductive paths and the defined internal paths of electrically active objects; the initial model does not calculate an external E-field around them.
6. The normalized model requires a source-return topology but does not require visible return geometry. An implicit remote return is treated as far away and adds no spatial field; an explicit return conductor has editable geometry and contributes while Simulation is on, whether its Visual state is on or off.
7. An unpaired endpoint is only the boundary of its wire or element. It does not automatically behave as a return, source, or ground/reference terminal.
8. For DC, “saturation” means that the complete wire has reached a steady \(\mathbf{E}^*\) state. The preferred term is **steady state**, because no magnetic or material saturation is involved.
9. Sources attached to opposite endpoints have opposite propagation directions. Their local \(\mathbf{E}^*\) contributions sum vectorially after reaching the same position, producing reinforcement, partial cancellation, or exact cancellation according to their signed values.
10. Changing, disabling, or removing a source creates a new source state at that terminal. The change progresses along the wire with the same \(v_p^*\); each affected \(\mathbf{E}^*\) and \(\mathbf{B}^*\) contribution updates when the change reaches that position.

In a physical numerical model, an implicit remote return is insufficient for calculating the return conductor's spatial field because it has no geometry. A future calibrated mode must therefore require explicit return geometry or a separately defined numerical current-boundary model.

## 4. Deferred magnetic-material design

Iron rods and all magnetic-material response are excluded from the initial version. No magnetic-material model is required until the wire, source, field-composition, and visualization behaviour is stable. This feature can be planned separately later.

## 5. Visualization design

<table>
  <thead>
    <tr>
      <th>ID</th>
      <th>Choice</th>
      <th>Reason</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>V-01</td>
      <td>Original component-field lines are dotted with editable opacity, defaulting to 50%.</td>
      <td>Keeps the contribution from each source visible without competing with the resultant.</td>
    </tr>
    <tr>
      <td>V-02</td>
      <td>Hovering increases a component line's opacity; selecting it displays it at 100% opacity.</td>
      <td>Allows inspection of one source contribution without permanently obscuring other fields.</td>
    </tr>
    <tr>
      <td>V-03</td>
      <td>The summed vector field is shown with solid lines at solid opacity.</td>
      <td>Clearly distinguishes the composed field from its original source contributions.</td>
    </tr>
    <tr>
      <td>V-04</td>
      <td>Only portions of component lines participating in cancellation change from dotted to dashed.</td>
      <td>Shows where opposition occurs while retaining the solid resultant vector composition.</td>
    </tr>
    <tr>
      <td>V-05</td>
      <td>Component-loop density has both a selected-wire control and an overall apply-to-all-wires control, each ranging from 1 to 100 lines per \(L^*\) and defaulting to 10. Resultant density remains overall with the same range and default.</td>
      <td>Allows one wire to be inspected independently or all wire-component densities to be aligned in one action.</td>
    </tr>
    <tr>
      <td>V-06</td>
      <td>Magnetic-loop diameter encodes relative field strength; colour distinguishes field type or source rather than magnitude.</td>
      <td>Makes relative magnitude visible without uneven line placement or colour-depth ambiguity.</td>
    </tr>
    <tr>
      <td>V-07</td>
      <td>Electric and magnetic layers can be shown separately or together.</td>
      <td>The combined view may become unreadable with multiple wires.</td>
    </tr>
    <tr>
      <td>V-08</td>
      <td>All legends display normalized units explicitly.</td>
      <td>Prevents relational output from being mistaken for SI values.</td>
    </tr>
    <tr>
      <td>V-09</td>
      <td>The E-field layer is rendered only inside its wire. Its visible progression front is a transverse ring, not a moving particle.</td>
      <td>Implements the selected wire-confined E-field model without implying an external calibrated E-field or electron travelling at signal speed.</td>
    </tr>
    <tr>
      <td>V-10</td>
      <td>Component loops use violet dotted lines and resultant loops use teal solid lines. An enabled-by-default option offsets their evenly spaced positions so equal-density layers alternate rather than overlap.</td>
      <td>Separates the two field layers by colour, line style, and position while retaining an option to compare them on matched circles.</td>
    </tr>
  </tbody>
</table>

### 5.1 E-source controls

E sources shall use applicable IEC-style schematic symbols at their wire terminals and in the source controls.

A source matrix shall be docked across the top of the 3D canvas:

1. Each E source occupies one column.
2. The column header shows its identifier, IEC-style symbol, and attached wire endpoint.
3. Rows provide the relevant editable properties.
4. Properties that do not apply to the selected source type shall be hidden or disabled.

<table>
  <thead>
    <tr>
      <th>Property row</th>
      <th>Purpose</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Simulation</td>
      <td>Includes or excludes the source from field calculation without deleting it.</td>
    </tr>
    <tr>
      <td>Visual</td>
      <td>Shows or hides the source and reference markers without changing field calculation.</td>
    </tr>
    <tr>
      <td>Wire endpoint</td>
      <td>Shows or changes the endpoint to which the source is attached.</td>
    </tr>
    <tr>
      <td>Return path</td>
      <td>Selects a remote return with zero field contribution or an explicit editable return wire.</td>
    </tr>
    <tr>
      <td>Return direction</td>
      <td>Selects the endpoint at which the propagated return state enters an explicit return wire.</td>
    </tr>
    <tr>
      <td>Propagation / E direction</td>
      <td>Shows source-state propagation toward the opposite endpoint and the instantaneous E/current direction opposite to electron motion.</td>
    </tr>
    <tr>
      <td>Source mode</td>
      <td>Selects steady or pulse-pattern operation.</td>
    </tr>
    <tr>
      <td>Electron action</td>
      <td>Selects push or pull in steady mode. In pattern mode, it displays the currently active slot.</td>
    </tr>
    <tr>
      <td>Pulse shape</td>
      <td>Selects sine lobe or square segment for pulse-pattern mode.</td>
    </tr>
    <tr>
      <td>Push / pull pattern</td>
      <td>Sets positive integer counts such as \(1:1\) or \(2:1\). The displayed sequence follows push slots with pull slots.</td>
    </tr>
    <tr>
      <td>Level(s)</td>
      <td>Sets one normalized level for steady mode, or independent push and pull levels for pulse-pattern mode.</td>
    </tr>
    <tr>
      <td>Frequency / period</td>
      <td>Pattern frequency is editable. Its calculated complete-pattern period \(T^*=1/f^*\) is displayed directly below it in the same grouped cell.</td>
    </tr>
    <tr>
      <td>Other time properties</td>
      <td>Provides applicable phase and start-time controls. Individual slots divide the complete pattern period equally.</td>
    </tr>
  </tbody>
</table>

### 5.2 Vector composition and cancellation display

Vector composition is calculated separately for each field type: E-field contributions combine with other E-field contributions, and B-field contributions combine with other B-field contributions. E and B are not summed with each other.

At every sampled position:

1. The original contribution from each source is retained and rendered as a dotted line.
2. Contributions are added as vectors regardless of whether their directions are parallel.
3. The resultant vector field is traced with solid lines at solid opacity.
4. Reinforcing directional components contribute normally to the solid resultant.
5. When contributors have opposing directional components, only the affected portions of their original dotted lines change to dashed.
6. The resultant after partial cancellation remains a solid line showing the remaining vector composition.
7. At exact cancellation, no resultant direction exists, so the solid resultant line disappears while the dashed contributor portions show what cancelled.

The amount of cancellation is evaluated from the individual contributions and the resultant:

\[
C
=
1-
\frac{\left\lVert\sum_i\mathbf{F}_i^*\right\rVert}
{\sum_i\left\lVert\mathbf{F}_i^*\right\rVert}
\]

Here \(C\) approaches 1 when strong contributions cancel and approaches 0 when they reinforce or do not oppose each other.

Component-line opacity is editable with a default of 50%. Hovering temporarily increases visibility, and selecting a component displays it at 100% opacity. Resultant lines remain at solid opacity. Component density is controlled per wire in lines per \(L^*\), from 1 to 100 with a default of 10; the overall component-density control applies its selected value to every wire. Resultant density is controlled overall with the same range and default. Both layers remain evenly spaced. The overall Components visibility is the clickable dotted-line control grouped under **Components / L***; Resultant uses the equivalent solid-line control under **Resultant / L***. Overall E*, B*, and Components controls gate their complete scene layers; independent E*, B*, and Components controls on each wire gate only that wire's display. When position separation is enabled, component and resultant loops use different arc-length phases so they alternate; disabling it aligns equal-density loops for direct comparison. Loop diameter represents relative strength.

### 5.3 Application window

1. The application window is resizable.
2. Its initial size is \(1366 \times 768\) pixels.
3. The E-source matrix remains docked above the 3D canvas.
4. Resizing must preserve access to the source controls and usable canvas space.
5. A new application session starts stopped at \(\tau=0\); field animation begins only after Play is selected.
6. All initial and newly added wires use the same default radius of \(0.01L^*\).

## 6. Conceptual component boundaries

<table>
  <thead>
    <tr>
      <th>Component</th>
      <th>Responsibility</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Scene model</td>
      <td>Wires, terminals, normalized parameters, and simulation state.</td>
    </tr>
    <tr>
      <td>Waveform model</td>
      <td>Steady push/pull and repeating directional pulse-pattern functions over normalized time.</td>
    </tr>
    <tr>
      <td>Field engine</td>
      <td>Per-wire contributions, vector summation, and cancellation values.</td>
    </tr>
    <tr>
      <td>Sampling model</td>
      <td>Determines where field vectors are evaluated and the level of detail during interaction.</td>
    </tr>
    <tr>
      <td>Renderer</td>
      <td>3D geometry, field lines, colour, animation, and cancellation overlays.</td>
    </tr>
    <tr>
      <td>Calibration layer</td>
      <td>Future mapping between normalized quantities and physical units without changing scene semantics.</td>
    </tr>
    <tr>
      <td>Project serializer</td>
      <td>Reads and writes a versioned, human-readable description of the scene and its editable settings.</td>
    </tr>
  </tbody>
</table>

The initial target is a TypeScript web application. The renderer recommendation is recorded in Section 12 but remains to be confirmed before P-01.

### 6.1 Project file format

Project files shall be declarative, scriptable, human-readable UTF-8 text, following the same general principle as Falstad's string-based circuit import/export. Falstad describes its export as producing “a string format for saving or transmission”: [Circuit Simulator JavaScript Interface](https://www.falstad.com/circuit/doc/js-interface.html).

<table>
  <thead>
    <tr>
      <th>Option</th>
      <th>Assessment</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Custom <code>.txt</code> line format</td>
      <td>Compact and similar to Falstad, but requires a custom parser and becomes harder to extend safely.</td>
    </tr>
    <tr>
      <td><code>.emisim</code> with JSON syntax</td>
      <td>Recommended. It remains plain editable text, supports standard scripting tools and nested 3D data, and gives the application a distinct project-file type.</td>
    </tr>
  </tbody>
</table>

The proposed `.emisim` content shall include:

1. File-format name and version.
2. Normalized scene and display settings.
3. Wires, circular radii, unit-length 3D control-point paths, stable object identifiers, and per-wire E*, B*, and Components display settings.
4. Terminals, E sources, directions, and waveform settings.
5. Per-wire and overall component lines-per-\(L^*\), overall resultant lines-per-\(L^*\), position separation, loop-diameter scale, colour, opacity, and overall visibility settings.
6. Optional human-readable names and notes.

Calculated field samples and animation frames shall not be saved in the project file; they are regenerated from the description. Animation export is deferred.

## 7. Interactive-update strategy

1. Cache the unit field contribution of every unchanged wire.
2. When only an E source or time changes, evaluate its delayed local state, then rescale and sum cached geometric contributions.
3. When one wire moves, recalculate only that wire's contribution.
4. Use lower sampling detail while geometry is being manipulated and restore detail when interaction stops.
5. Recalculate field-line paths only where the underlying sampled field changed materially.
6. Define a measurable interaction target after the intended platform and typical scene size are agreed.

## 8. Development phases

<table>
  <thead>
    <tr>
      <th>Phase</th>
      <th>Deliverable</th>
      <th>Exit condition</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>P-00</td>
      <td>Simulation contract</td>
      <td>Normalized quantities, E-field option, time meaning, and cancellation semantics are agreed.</td>
    </tr>
    <tr>
      <td>P-01</td>
      <td>3D scene and wire editing</td>
      <td>Multiple directed wire paths can be created, selected, edited, and removed.</td>
    </tr>
    <tr>
      <td>P-02</td>
      <td>Relational magnetic engine</td>
      <td>Steady and pulse-pattern E sources update \(B^*\) interactively for multiple wires.</td>
    </tr>
    <tr>
      <td>P-03</td>
      <td>Field visualization and cancellation</td>
      <td>Direction, relative strength, interference, and cancellation are readable and deterministic.</td>
    </tr>
    <tr>
      <td>P-04</td>
      <td>Relational electric engine</td>
      <td>The selected E-field model behaves consistently for terminals, direction, and multiple wires.</td>
    </tr>
    <tr>
      <td>P-05</td>
      <td>Project save and load</td>
      <td>A human-readable project file reproduces the editable scene and display settings.</td>
    </tr>
    <tr>
      <td>P-06</td>
      <td>Performance and usability pass</td>
      <td>The agreed reference scene remains interactive and visually stable.</td>
    </tr>
    <tr>
      <td>P-07</td>
      <td>Optional calibrated mode</td>
      <td>Selected normalized quantities can be mapped to physical units and checked against reference cases.</td>
    </tr>
  </tbody>
</table>

## 9. Relational validation

The normalized version is validated by invariants rather than absolute field values:

1. Doubling one E-source level doubles its contribution while the baseline model remains linear.
2. Changing electron action from push to pull reverses the corresponding E/current and magnetic-field directions.
3. Equal opposing contributions produce a smaller resultant and a higher cancellation value.
4. Rotating or translating an isolated scene preserves the same relative field pattern.
5. A DC source front progresses at the selected \(v_p^*\), then remains constant with a static \(\mathbf{B}^*\) while the source remains active.
6. Unchanged geometry produces deterministic results.
7. Saving and reopening a project reproduces the same editable scene and settings.
8. Resizing the window preserves source-control access and usable canvas space.
9. Increasing sampling resolution converges toward a visually stable pattern.
10. Two equal DC sources attached to opposite endpoints cancel locally after both contributions reach the same position.
11. A source change, disable, or removal propagates from its terminal and removes or replaces its dependent field contribution as it advances.
12. Changing playback rate \(q\) does not change the calculated field at the same normalized time \(\tau\).
13. Equal-magnitude \(1:1\) patterns have zero directional mean; \(2:1\) patterns have a net push bias.
14. Source-state propagation remains terminal-to-endpoint even when electron action and E/current direction reverse.
15. Creating, extending, and editing wires preserves exact \(1L^*\) spans. An endpoint snaps to the unit sphere around its fixed neighbour; an interior point snaps to the nearest position that remains one unit from both fixed neighbours. Moving a complete wire preserves every span and relative point position.
16. Per-wire E*, B*, and Components visibility gates only the selected wire, while the corresponding overall control gates the complete scene layer.
17. Visual off hides a wire or source marker without changing its E* or B* contribution. Simulation off retains the element in the project but removes its contribution until switched on again.
18. A remote return adds no separate field contribution. Selecting an explicit return wire adds the same source state along that wire from the selected entry endpoint.

The later calibrated mode should add analytical reference cases, beginning with a straight wire, paired wires, a loop, and a simple rod/coil arrangement.

## 10. Decisions required before implementation

1. D-01 — Resolved: use the E-A terminal model with multiple terminal-bound E sources.
2. D-02 — Resolved for the relational wire model: use IEC-style source symbols and a column-per-source matrix above the canvas. Each source uses a source-return terminal pair; its return may be an implicit remote return, treated as far away with zero spatial-field contribution, or an explicit editable 3D return wire. The matrix selects the return wire and its entry endpoint. Simulation and Visual states are independent.
3. D-03 — Resolved: use the finite-radius analytical model for a circular wire with a uniform normalized internal-current distribution.
4. D-04 — Resolved: frequency is editable; calculated period is displayed below it in the same grouped source cell.
5. D-05 — Resolved: component fields are violet and dotted; only their cancelling portions become dashed; the vector-summed resultant is teal and solid. Component opacity defaults to 50%, increases on hover, and becomes 100% when selected. Component and resultant densities are independent, default to 10 lines per \(L^*\), and range from 1 to 100. Their positions alternate by default and can be switched to matched positions. Loop diameter represents relative field strength.
6. D-06 — Resolved: exclude the iron rod and all magnetic-material response from the initial version.
7. D-07 — Partly resolved: use a TypeScript web application in a resizable window initially sized to \(1366 \times 768\) pixels. Three.js with WebGLRenderer is recommended but not yet confirmed; reference scene complexity remains open for performance planning.
8. D-08 — Partly resolved: project save/load is required using a declarative, scriptable, human-readable text file; animation export is deferred. The recommended format is JSON syntax in a dedicated `.emisim` file rather than an unstructured `.txt` file.
9. D-09 — Resolved: replace separate DC/AC/pulse source types with steady push/pull and directional pulse-pattern modes. Pulse patterns use sine-lobe or square slots, configurable push/pull counts, independent levels, pattern frequency, and phase. Push/pull names electron action; E/current direction is opposite.
10. D-10 — Resolved: adjacent wire control points are exactly \(1L^*\) apart. Extending a wire inserts complete unit-length spans. Moving an existing point snaps it to a position that keeps its adjacent spans at one unit. Component density is stored per wire, and the overall component-density control applies one value to all wires. E*, B*, and Components have independent per-wire visibility controls in addition to the overall controls. Overall Components and Resultant visibility use the dotted or solid line inside their combined density controls.

## 11. Reference basis

1. OpenStax describes the Biot-Savart law as calculating the magnitude and direction of the magnetic field produced by current in a wire: [“The equation used to calculate the magnetic field produced by a current is known as the Biot-Savart law.”](https://openstax.org/books/university-physics-volume-2/pages/12-1-the-biot-savart-law)
2. NIST distinguishes \(B\) as magnetic flux density, \(H\) as magnetic field strength, and \(M\) as magnetization: [Units for Magnetic Properties](https://www.nist.gov/document/magneticunitspdf).
3. OpenStax states that there is [“a relationship between the magnetic field and its source, electric current”](https://openstax.org/books/university-physics-volume-2/pages/12-5-amperes-law), including steady current.
4. The separate displacement-current effect is described by OpenStax as accounting for [“a changing electric field producing a magnetic field”](https://openstax.org/books/university-physics-volume-2/pages/16-1-maxwells-equations-and-electromagnetic-waves).
5. OpenStax defines conventional current as moving with the electric field and states that [“Negative charges move in the direction opposite to the electrical field”](https://openstax.org/books/university-physics-volume-2/pages/9-1-electrical-current).
6. OpenStax defines alternating current as [“the flow of electric charge that periodically reverses direction”](https://openstax.org/books/college-physics-2e/pages/20-glossary).

## 12. Simplified future development direction

For the selected web application, JavaScript is the browser language, but **TypeScript is the selected source language**. TypeScript adds type checking for scene objects, wire geometry, sources, vectors, and project-file data, then converts to JavaScript for execution in the browser.

The effort ratings below are relative assessments for this project, not general language rankings.

<table>
  <thead>
    <tr>
      <th>Language</th>
      <th>Relative initial effort</th>
      <th>Fit for this project</th>
      <th>Main disadvantage</th>
      <th>Suggested role</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>JavaScript</td>
      <td>Lowest</td>
      <td>Direct browser development and rapid prototyping.</td>
      <td>Its dynamic typing gives less protection as the scene and field-data structures become more complex.</td>
      <td>Browser runtime, but not the preferred source language.</td>
    </tr>
    <tr>
      <td>TypeScript</td>
      <td>Low</td>
      <td>Same browser ecosystem as JavaScript, with compile-time checking of structured data.</td>
      <td>Adds a compilation step and requires type definitions.</td>
      <td><strong>Selected for the complete initial application.</strong></td>
    </tr>
    <tr>
      <td>Rust compiled to WebAssembly</td>
      <td>Medium to high</td>
      <td>Suitable for an isolated calculation engine if later numerical work becomes too slow in JavaScript.</td>
      <td>Steeper learning and more integration work across the JavaScript/WebAssembly boundary.</td>
      <td>Optional later field-calculation kernel, only after profiling.</td>
    </tr>
    <tr>
      <td>C++ compiled to WebAssembly</td>
      <td>High</td>
      <td>Useful if an existing C++ numerical solver must be reused or a native application becomes a firm requirement.</td>
      <td>More complex memory management, build, integration, and browser debugging.</td>
      <td>Not recommended initially without an existing C++ codebase.</td>
    </tr>
    <tr>
      <td>Python through Pyodide</td>
      <td>Low for mathematical experiments; medium for the application</td>
      <td>Convenient for reference calculations, model experiments, and numerical validation.</td>
      <td>Adds a Python/WebAssembly runtime to the browser; long calculations still require background execution to avoid blocking the interface.</td>
      <td>Reference and validation tools, not the primary application language.</td>
    </tr>
  </tbody>
</table>

### 12.1 Recommended progression

1. Build the initial web application and relational field engine in TypeScript.
2. Keep user interface, 3D rendering, field calculation, and `.emisim` serialization as separate modules.
3. Move field calculation to a background worker only when measurements show that it interrupts interaction.
4. Measure performance before adding another language.
5. If a measured calculation bottleneck remains, move only that calculation kernel to Rust/WebAssembly while retaining TypeScript for the application.
6. Keep the `.emisim` format independent of implementation language.
7. Consider a standalone package and calibrated numerical mode later without maintaining a separate simulator codebase.

### 12.2 Technical basis

1. MDN describes JavaScript as [“most well-known as the scripting language for Web pages”](https://developer.mozilla.org/en-US/docs/Web/JavaScript).
2. The TypeScript project states: [“TypeScript code converts to JavaScript, which runs anywhere JavaScript runs”](https://www.typescriptlang.org/).
3. The Rust project describes WebAssembly as working with JavaScript to support [“processing-heavy or low-level tasks”](https://rust-lang.org/what/wasm/).
4. Emscripten documents that [“Emscripten compiles to WebAssembly by default”](https://emscripten.org/docs/compiling/WebAssembly.html).
5. Pyodide describes itself as [“a Python distribution for the browser and Node.js based on WebAssembly”](https://pyodide.org/en/stable/), and warns that long-running WebAssembly work on the main browser thread [“can make UI non-responsive”](https://pyodide.org/en/stable/usage/index.html).

### 12.3 3D renderer comparison

<table>
  <thead>
    <tr>
      <th>Option</th>
      <th>Initial effort</th>
      <th>Relevant advantage</th>
      <th>Relevant disadvantage</th>
      <th>Assessment</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Three.js with WebGLRenderer</td>
      <td>Low to medium</td>
      <td>Provides a focused scene, camera, geometry, material, line, and interaction layer while leaving the simulator architecture under project control.</td>
      <td>The project must still implement its own editor workflow, domain model, and specialized field-line logic.</td>
      <td><strong>Recommended for P-01 and the initial version.</strong></td>
    </tr>
    <tr>
      <td>Babylon.js</td>
      <td>Medium</td>
      <td>A broader 3D engine with maintained WebGL and WebGPU support.</td>
      <td>Introduces more engine-level systems and conventions than the current scientific editor requires.</td>
      <td>Good alternative if broader engine features become requirements.</td>
    </tr>
    <tr>
      <td>Direct WebGL 2</td>
      <td>High</td>
      <td>Maximum control over rendering and broad modern-browser support.</td>
      <td>Requires low-level buffers, shaders, picking, resource management, and scene abstractions.</td>
      <td>Not justified for the initial version.</td>
    </tr>
    <tr>
      <td>Direct WebGPU</td>
      <td>Highest</td>
      <td>Supports modern rendering and general GPU computation.</td>
      <td>More complex and not yet available across all widely used browsers.</td>
      <td>Consider only after profiling identifies work suitable for GPU computation.</td>
    </tr>
  </tbody>
</table>

Three.js with WebGLRenderer is recommended initially. The official Three.js guidance says WebGPURenderer is [“still in an experimental state”](https://threejs.org/manual/en/webgpurenderer) and that WebGLRenderer remains [“the recommended choice for pure WebGL 2 applications”](https://threejs.org/manual/en/webgpurenderer). Babylon.js documents that [“Support for WebGL and WebGPU is maintained side by side”](https://doc.babylonjs.com/setup/support/webGPU/). MDN notes that WebGL and its shader language [“are complex”](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API), while WebGPU currently has [limited browser availability](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API).

## 13. P-00 simulation contract

P-00 is complete. Its TypeScript representation is stored in [`src/simulation-contract.ts`](../src/simulation-contract.ts) and remains independent of the future renderer.

The agreed dynamic rules are:

1. A terminal source progresses toward the opposite endpoint at adjustable normalized speed \(v_p^*\).
2. Playback rate \(q\) is independent of propagation speed.
3. An E-source contribution exists only where its state has arrived and is confined to the wire interior.
4. Multiple arrived contributions at the same position sum as vectors.
5. A steady DC source retains static \(\mathbf{E}^*\) and \(\mathbf{B}^*\).
6. Source edits, disable operations, and removals propagate their replacement state and update every dependent contribution.
7. Push/pull describes electron motion; displayed E/current direction and the resulting \(\mathbf{B}^*\) orientation use the opposite conventional direction.
8. A pulse-pattern source uses sine-lobe or square slots and a repeating push/pull count such as \(1:1\) or \(2:1\).

## 14. Initial workspace layout

1. The initial scene contains a straight wire of exactly \(1\,L^*\) with an attached E-source and a separate bare, closed sinusoidal loop made from several \(1\,L^*\) spans. The loop duplicates its first control point as its final endpoint so the two ends connect. Control points are visible on both wires.
2. The 3D canvas occupies the full application window.
3. Every control panel floats over the canvas and can be moved using its drag handle.
4. Sliders and other controls size themselves to their panel rather than to the application window.
5. The Display panel controls panel scale from 70% to 140% and panel font size from 8 px to 16 px. These settings do not alter the 3D scene scale.
6. Wire geometry and E-sources are independent. All wires use the same material and display properties; only their shape and 3D position differ. A wire may have no source, and the selected wire has an E-source option for attaching or removing its excitation.
7. Every added E-source automatically derives a paired return terminal, initially represented by the existing imaginary ground/reference marker and an implicit remote return. The remote return is considered far away and has no separate field contribution. The source matrix can instead assign a normal editable wire as the explicit return and choose the endpoint at which the return state enters it. Deleting the source removes its paired return relationship.
8. Each wire and source has independent Simulation and Visual states. Simulation off removes its field participation without deleting it. Visual off hides only the object or terminal marker while its calculated field remains active.
9. A bare wire contributes no direct \(\mathbf{E}^*\) or \(\mathbf{B}^*\) in the current model. Passive mutual induction from nearby time-varying fields is not yet implemented and remains a later physical-model extension.
10. Closed loops, coils, sinusoids, and irregular wire shapes begin with the same \(1\,L^*\) construction rule. A duplicated closing endpoint is one logical joint, so moving either stored copy moves both and keeps the loop closed.
11. Move has two selection scopes: selecting a wire translates the wire and all its control points together; selecting one unjoined control point moves only that logical point while its adjacent spans remain exactly \(1L^*\). Moving a joined wire translates every wire connected through junctions as one rigid assembly.
12. Hold Ctrl while selecting two control points, then use Join points. The second wire is translated until the selected points coincide, and a shared junction is stored without merging or deleting either wire. The initial implementation requires points on different wires and requires an existing junction to be split before either member is joined again.
13. Split point removes the selected control point from its junction. It does not divide the wire or create another wire. A joined point must be split before it can be moved independently.
