---
layout: page
permalink: /publications/
title: Publications
description: Papers, presentations and posters by Carlos A. Leyva-Capote.
---

<section class="section" aria-labelledby="h-papers">
  <h2 class="label" id="h-papers">Papers</h2>
  <div>
    {% bibliography --query @inproceedings* @conference* %}
  </div>
</section>

<section class="section" aria-labelledby="h-talks">
  <h2 class="label" id="h-talks">Presentations &amp; Posters</h2>
  <div>
    {% bibliography --query @misc* %}
  </div>
</section>
