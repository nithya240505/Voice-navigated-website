function addScheme() {
    const name = document.getElementById("scheme_name").value;
    const desc = document.getElementById("description").value;

    let formData = new FormData();
    formData.append("scheme_name", name);
    formData.append("description", desc);

    fetch("add_scheme.php", {
        method: "POST",
        body: formData
    })
    .then(r => r.text())
    .then(res => {
        alert(res);
    })
    .catch(err => console.error(err));
}
