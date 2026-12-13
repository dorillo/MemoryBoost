// Показываем, сколько действий уже выполнено. Числа предыдущих шагов скрыты.
export function path(canvas, total, step) {
  const pen = canvas.getContext("2d");
  const style = getComputedStyle(canvas);
  const space = canvas.width / total;
  pen.clearRect(0, 0, canvas.width, canvas.height);
  pen.lineWidth = 4;
  pen.strokeStyle = style.color;
  pen.beginPath();
  pen.moveTo(space / 2, 36);
  pen.lineTo(canvas.width - space / 2, 36);
  pen.stroke();
  for (let i = 0; i < total; i++) {
    const x = (i + 0.5) * space;
    pen.beginPath();
    pen.fillStyle = i <= step ? style.color : style.backgroundColor;
    pen.arc(x, 36, i === step ? 23 : 14, 0, Math.PI * 2);
    pen.fill();
    pen.stroke();
    if (i === step) {
      pen.fillStyle = style.backgroundColor;
      pen.beginPath();
      pen.arc(x, 36, 9, 0, Math.PI * 2);
      pen.fill();
    }
  }
}
