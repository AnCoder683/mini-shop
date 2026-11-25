import { app } from "./app";

const port = Number(process.env.PORT) || 3000;

// Express 5: nếu listen lỗi (vd cổng bị chiếm), lỗi được truyền vào callback này
app.listen(port, (error) => {
  if (error) {
    console.error(`Cannot start server: ${error.message}`);
    process.exit(1);
  }
  console.log(`Server running on http://localhost:${port}`);
});
