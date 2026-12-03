# VM3 · Run the Campus IT Helpdesk with Docker

You can do Part 5 while your partner prepares VM1 and VM2. Windows is your client. VM3 hosts three containers: Nginx serves React and forwards requests to Express at `api:8000`; Express connects to PostgreSQL at `db:5432`. Windows reaches only HTTPS port 443.

## 1. Download two files on Windows

1. For an Intel or AMD Windows laptop, download the **Windows hosts** installer from [Oracle VirtualBox](https://www.virtualbox.org/wiki/Downloads). Run the installer and keep its networking features enabled.
2. Download the **64-bit PC (AMD64) server install image** ending in `live-server-amd64.iso` from [Ubuntu Server 24.04 LTS](https://releases.ubuntu.com/24.04/). Keep the ISO in Downloads. VirtualBox will use it as the Ubuntu installation disk.

## 2. Create the VM

In VirtualBox choose **New**. Name the VM using the lower roll number followed by `-docker` (example: `bscs25027-docker`). Select the downloaded ISO. Choose manual installation (skip unattended installation). For a typical laptop, start with 2 virtual CPUs, 4 GB RAM and a 30 GB dynamically allocated disk if those resources are available.

Choose the lab subnet with your partner. On Windows, check `route print -4` for overlaps. This guide uses `192.168.27.0/24` as an example. Use the manual's alternative subnet if needed. In VirtualBox Network Manager create or reuse a **host-only** network with host address `192.168.27.1`, mask `255.255.255.0` and DHCP disabled. With VM3 powered off, open its network settings. Adapter 1 uses NAT for downloads. Enable Adapter 2 and select that same host-only network.

Start VM3 and follow the Ubuntu Server installer. Set the Ubuntu server name to the lab hostname, choose a username and password, and select OpenSSH Server. For storage choose the new virtual disk you allocated. Reboot into Ubuntu after installation. Eject the ISO if the installer appears again.

## 3. Set the lab address on VM3

At the Ubuntu console run `ip -br addr` and `ip route`. Identify the NAT interface by its default route. Run `ls /etc/netplan` and edit the existing YAML with sudo nano. Keep the real interface names. Example:

```yaml
network:
  version: 2
  ethernets:
    enp0s3:
      dhcp4: true
    enp0s8:
      dhcp4: false
      addresses: [192.168.27.30/24]
```

Use `sudo netplan try` at the console and confirm the configuration. Check `hostname`, `ip -br addr` and `ip route`. Windows should reach VM3 with `ping 192.168.27.30`. NAT supplies the default gateway. The lab adapter has none. Leave UFW disabled on this dedicated lab VM as directed by the manual.

## 4. Install Docker Engine inside Ubuntu

Follow **Install using the apt repository** in the [official Docker Engine instructions for Ubuntu](https://docs.docker.com/engine/install/ubuntu/#install-using-the-apt-repository). Install the engine, CLI, Buildx and Compose plugin. Run these checks on VM3:

```bash
sudo docker run --rm hello-world
sudo docker compose version
sudo apt install -y git openssl curl netcat-openbsd
git clone https://github.com/bscs25071-jpg/Campus-IT-HelpDesk.git
cd Campus-IT-HelpDesk
```

If you already cloned the repository, enter it and run `git pull --ff-only`.

## 5. Prepare this VM's secrets and HTTPS certificate

Stay in the repository root on VM3. Run the next block once. The .env file contains a fresh database password, signing secret and encryption key. Keep this file when you restart or update the app. The command protects an existing file against replacement.

```bash
(
  set -eC
  umask 077
  printf 'DB_PASSWORD=%s\nJWT_SECRET=%s\nENCRYPTION_KEY=%s\n' \
    "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" > .env
)
```

Use the actual static IP from step 3 below. Confirm `hostname -s` matches the expected VM name. On first setup create the certificate and key.

```bash
LAB_IP=192.168.27.30
mkdir -p tls
(umask 077; openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
  -keyout tls/web.key -out tls/web.crt -subj "/CN=$(hostname -s)" \
  -addext "subjectAltName=DNS:$(hostname -s),IP:$LAB_IP")
```

## 6. Build, start and verify

```bash
sudo docker compose config --quiet
sudo docker compose up -d --build --wait
sudo docker compose ps
curl --cacert tls/web.crt "https://$LAB_IP/api/v1/health"
```

Expect three running services. The JSON response should identify the API container and report `databaseReachable: true`. Open **https://192.168.27.30** on Windows, using your actual IP. The lab certificate is self-signed. Register a test student and create a ticket. Stop with `sudo docker compose down`; start again with `sudo docker compose up -d --wait`. Sign back in and open the same ticket to verify the database volume survives. Keep the volume and .env throughout the lab.

## 7. Capture evidence for Part 5

On VM3, save these outputs with the hostname visible:

```bash
sudo docker network ls
sudo docker network inspect lab-net
sudo docker compose exec web getent hosts api
sudo docker compose exec web getent hosts db
ip addr show
sudo iptables -t nat -L -n -v
sudo docker compose ps
curl -k https://localhost/api/v1/health
nc -vz "$LAB_IP" 8000
nc -vz "$LAB_IP" 5432
```

Record the bridge subnet, gateway and container addresses. Point out the DNAT rule that forwards host port 443 to Nginx. On Windows use `Test-NetConnection 192.168.27.30 -Port 443` and repeat for 8000 and 5432. Expect only 443 to succeed. Use VM3's lab IP for these host-port checks. Container addresses live on the bridge.

Use browser DevTools to record the student login response. Check 401 by requesting /api/v1/tickets while signed out. Check 403 by opening /api/v1/admin/tickets as a student. To check the login limiter, send six quick POSTs to the lab login route with an empty JSON object. The API may return 400 for the early requests and Nginx should return 429 once the burst is exhausted.

```bash
for i in 1 2 3 4 5 6; do
  curl --cacert tls/web.crt -s -o /dev/null -w '%{http_code}\n' \
    -H 'Content-Type: application/json' -d '{}' "https://$LAB_IP/api/v1/auth/login"
done
sudo docker compose logs --tail=30 web api
```

To create an admin for the dashboard test, use a new email and read the password privately:

```bash
read -rp 'Admin email: ' ADMIN_EMAIL
read -rsp 'Admin password: ' ADMIN_PASSWORD; echo
export ADMIN_EMAIL ADMIN_PASSWORD
sudo --preserve-env=ADMIN_EMAIL,ADMIN_PASSWORD docker compose exec -T \
  -e ADMIN_EMAIL -e ADMIN_PASSWORD api node setup.js admin
unset ADMIN_EMAIL ADMIN_PASSWORD
```

Once VM1 and VM2 also work, complete the manual's comparison table using your observed IP assignment, name resolution, isolation, port exposure, start-up time and resources.
