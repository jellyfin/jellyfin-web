function onFinish() {
    window.location.href = '';
}

export default function (view) {
    view.querySelector('.btnWizardNext').addEventListener('click', onFinish);
}
