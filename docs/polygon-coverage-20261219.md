# Polygon coverage refinement — 2026-12-19

Analytical polygons remain the source of classes, areas, adjacency and export metrics. Aggregation requires the same directional alignment components and terrain classes. Small zones are never relabelled into a different CPS class.

The display layer refines each shared internal TopoJSON arc once. Junctions, exterior boundaries and holes remain fixed. The weight starts at 1/8 and can decrease to 1/64. Every candidate must preserve coverage, introduce no overlap or new crossings, and stay within 2% of each analytical polygon's area. Otherwise the complete analytical coverage is displayed. Existing valid point contacts between MultiPolygon components are retained. The control affects presentation only.

Production exports were checked independently with Shapely: 129 night-time zones and 141 daytime zones; all 540 analytical/display geometries valid, identical classes and analytical attributes, no coverage difference or overlap. The daytime result retained 22 zones classified 3/3. Accepted refinements affected 31 and 29 shared arcs; maximum visual area difference was 0.586%. These tests do not establish predictive or operational fire-model accuracy.

Build: `node tools/build-zones.cjs`. Tests: `node test-display.cjs`, `node test-coverage-guards.cjs`, `node test-origin-race.cjs`, plus the existing tests. The synthetic tests cover shared boundaries, junctions, holes, class preservation, immutability and bounded fallback. Vendored TopoJSON versions and ISC notices are retained; Turf 7.2.0 is a test dependency with its MIT notice.
