// The coordinates of the finished object for (a), for _includes/figure-ambiguity.html and _src/og.html.
//
// The figure is laid out by assets/js/site.js from measured type, so the copy that is shown without JavaScript
// has to be read off a rendered page. Open the home page, choose "The detective", wait for the object to be
// built, and run this in the console (or evaluate it from a script: its value is the text below).
// It gives the fourteen <line> elements and each head's --x and --y, in the 100 x 68 box of the markup.
(function () {
  var tree = document.querySelector("[data-tree]");
  var box = tree.getBoundingClientRect();
  var ux = 100 / box.width;
  var uy = 68 / box.height;
  var n = function (v) {
    return String(Math.round(v * 100) / 100);
  };
  var out = [];
  tree.querySelectorAll("svg line").forEach(function (el) {
    if (el.style.visibility === "hidden") return;
    out.push(
      "<line" +
        (el.classList.contains("is-pp") ? ' class="is-pp"' : "") +
        ' x1="' + n(el.getAttribute("x1") * ux) + '" y1="' + n(el.getAttribute("y1") * uy) +
        '" x2="' + n(el.getAttribute("x2") * ux) + '" y2="' + n(el.getAttribute("y2") * uy) + '" />'
    );
  });
  tree.querySelectorAll("[data-h]").forEach(function (el) {
    var r = el.getBoundingClientRect();
    out.push(
      el.getAttribute("data-h") + ": --x: " + n((r.left - box.left) * ux) + "; --y: " + n((r.top + r.height / 2 - box.top) * uy)
    );
  });
  out.push("type: " + n((parseFloat(getComputedStyle(tree.querySelector("[data-h]")).fontSize) / box.width) * 100) + "cqw");
  return out.join("\n");
})();
