// The 25 first-pass sketches, in groups of five. The shortlist order is separate.
(function(g) {
  const families = [
    ['Objects that run out', [
      ['layers','Layers','Peel away sheets from an isometric stack.','An empty stack still has a recognizable silhouette.'],
      ['spool','Spool','Unwind a coil of fine thread.','The spiral closes up at toolbar size.'],
      ['book','Bookmark','Move a ribbon down the edge of a page.','The ribbon suggests a saved chat.'],
      ['fan','Fan','Open a hand of overlapping paper leaves.','A single pivot makes the difference between nearly full and nearly empty visible.'],
      ['matchbook','Matchbook','Remove one match for every tenth spent.','Individual matches imply a fixed number of requests.']
    ]],
    ['Light and material', [
      ['tide','Tide','Let a waterline fall inside a small glass tile.','A level is legible even before reading the number.'],
      ['eclipse','Eclipse','Move a curved shadow across a luminous moon.','The changing silhouette works with very little ink.'],
      ['prism','Prism','Light a cut crystal from its lower point.','Distinct facets give the extension a recognizable mark.'],
      ['candle','Candle','Shorten a taper as capacity falls.','It looks like a countdown.'],
      ['iris','Aperture','Close six overlapping blades.','A camera control would be confusing beside an upload button.']
    ]],
    ['Printed matter', [
      ['pass','Pass','Pair the window and remaining value on a perforated ticket.','The window stays visible without opening the tooltip.'],
      ['ink','Dipped type','Fill the numerals themselves with a contrasting ink.','The number doubles as the meter and saves horizontal space.'],
      ['stamp','Postmark','Fade a circular stamp around the reading.','The outer circle competes with the clock.'],
      ['fraction','Fraction','Stack the remaining value above 100.','Two baselines force very small type.'],
      ['page','Page corner','Fold a corner over the percentage.','The fold interferes with long decimals.']
    ]],
    ['Patterns and instruments', [
      ['weave','Weave','Carry color along two interlaced strands.','A compact silhouette can stand on its own until focus.'],
      ['scale','Scale','Set a fine index over an engraved measuring scale.','The pointer gives a precise location, including at either endpoint.'],
      ['mosaic','Mosaic','Light a diagonal lattice of cut tiles from the bottom.','The outer diamond stays stable as the interior changes.'],
      ['needle','Compass','Turn a needle between two small stops.','Another dial would sit too close to the clock.'],
      ['tree','Branches','Prune a branching network from its tips.','Small branches merge at normal size.']
    ]],
    ['Part of the composer', [
      ['seam','Edge seam','Trace capacity along the composer border.','It would rely on the host’s border geometry.'],
      ['send','Send halo','Wrap progress around the send button.','Too easy to mistake for generation progress.'],
      ['caret','Caret','Place the reading beside the text cursor.','A moving target interrupts typing.'],
      ['counter','Margin note','Print a small number in the composer gutter.','It can be mistaken for a character count.'],
      ['tab','Pull tab','Extend a small tab from the composer corner.','It risks clipping or covering nearby controls.']
    ]]
  ];
  const order=['layers','tide','pass','eclipse','weave','fan','ink','mosaic','scale','prism'];
  const ideas=families.flatMap(([family,items])=>items.map(([id,name,concept,reason])=>({id,name,concept,reason,family})));
  g.QuotaDirections={ideas,finalists:order.map(key=>ideas.find(idea=>idea.id===key))};
})(globalThis);
