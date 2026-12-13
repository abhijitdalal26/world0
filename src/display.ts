import * as T from "three";
// Draw an illustrative interface on the in-world monitor rather than copying product screenshots.
export function display(label: string, accent: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 360;
  const c = canvas.getContext("2d")!;
  const rect = (
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    r = 8,
  ) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  rect(0, 0, 640, 360, "#10273e", 0);
  rect(0, 0, 640, 74, "#20435e", 0);
  for (let k = 0; k < 3; k++)
    rect(30 + k * 22, 29, 14, 14, ["#ff7757", "#ffca52", "#45cdb2"][k]);
  c.fillStyle = "white";
  c.font = "bold 36px Arial";
  c.fillText(label, 114, 49, 500);
  if (
    /chat|gpt|claude|gemini|copilot|deepseek|messenger|teams|llama|grok|perplexity/i.test(
      label,
    )
  ) {
    rect(198, 96, 412, 54, accent, 24);
    rect(28, 166, 422, 96, "#446179", 22);
    for (let k = 0; k < 3; k++)
      rect(53, 185 + k * 22, k === 2 ? 192 : 340, 9, "#cbe8f4");
    rect(25, 282, 585, 56, "#234963", 22);
    rect(554, 291, 38, 38, accent, 18);
  } else if (
    /excel|sheets|tableau|analytics|power bi|salesforce/i.test(label)
  ) {
    for (let j = 0; j < 7; j++)
      for (let k = 0; k < 4; k++)
        rect(18 + k * 67, 95 + j * 34, 61, 30, j === 0 ? accent : "#4b6b83", 2);
    for (let k = 0; k < 6; k++) {
      const h = 70 + ((k * 83) % 125);
      rect(318 + k * 50, 323 - h, 39, h, k % 2 ? accent : "#6dcfef");
    }
  } else if (
    /studio|developer|github|sdk|api|python|code|java|linux|sql|terminal|cuda/i.test(
      label,
    )
  ) {
    for (let j = 0; j < 10; j++) {
      rect(25, 96 + j * 24, 18, 10, "#557b94");
      rect(70 + (j % 4) * 24, 96 + j * 24, 90, 13, j % 2 ? accent : "#f1aa4b");
      rect(174 + (j % 4) * 24, 96 + j * 24, 95 + j * 19, 13, "#93cdeb");
    }
  } else if (
    /video|music|spotify|tv|youtube|movie|netflix|stream|prime|game|disney/i.test(
      label,
    )
  ) {
    rect(25, 94, 590, 194, "#345977");
    c.fillStyle = accent;
    c.beginPath();
    c.moveTo(289, 128);
    c.lineTo(390, 190);
    c.lineTo(289, 248);
    c.fill();
    rect(25, 312, 590, 10, "#46617a");
    rect(25, 312, 230, 10, accent);
  } else {
    for (let j = 0; j < 2; j++)
      for (let k = 0; k < 4; k++) {
        rect(24 + k * 151, 95 + j * 122, 136, 106, "#274762");
        rect(
          67 + k * 151,
          110 + j * 122,
          50,
          50,
          [accent, "#8cc8ff", "#ffb04d", "#3bdac1"][(k + j) % 4],
          14,
        );
        rect(48 + k * 151, 173 + j * 122, 87, 10, "#b3d8e4");
      }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const panel = new T.Mesh(
    new T.PlaneGeometry(2.9, 1.74),
    new T.MeshBasicMaterial({ map }),
  );
  panel.position.set(0, 1.41, 0.14);
  return panel;
}
