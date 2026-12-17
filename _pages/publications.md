---
layout: page
permalink: /publications/
title: Publications
description: Papers, presentations and posters by Carlos A. Leyva-Capote.
---

<section class="section split" aria-labelledby="h-papers">
  <div class="aside">
    <h2 class="h" id="h-papers">Papers</h2>
  </div>
  <div class="main">
    {% bibliography --query @inproceedings* @conference* %}
  </div>
</section>

<section class="section split" aria-labelledby="h-talks">
  <div class="aside">
    <h2 class="h" id="h-talks">Presentations &amp; Posters</h2>
  </div>
  <div class="main">
    {% bibliography --query @misc* %}
  </div>
</section>
