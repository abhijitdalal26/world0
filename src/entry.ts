const params = new URLSearchParams(location.search);
if (params.has("surf")) {
  import("./surf/start");
} else {
  import("./main");
}
