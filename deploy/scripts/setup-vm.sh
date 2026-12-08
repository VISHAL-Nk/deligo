#!/usr/bin/env bash
# One-time setup of a fresh Ubuntu 22.04/24.04 server (Oracle Ampere A1 or any VPS).
# Run as a sudo user: bash setup-vm.sh
set -euo pipefail

echo "== Updates and basics"
sudo apt-get update
sudo apt-get -y upgrade
sudo apt-get install -y ca-certificates curl git ufw unattended-upgrades
sudo dpkg-reconfigure -f noninteractive unattended-upgrades

echo "== Docker Engine + Compose plugin"
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sudo sh
fi
sudo usermod -aG docker "$USER"

echo "== Firewall: SSH, HTTP, HTTPS"
# Oracle's Ubuntu images ship iptables rules that block everything but SSH.
if sudo iptables -S INPUT 2>/dev/null | grep -q "REJECT"; then
  sudo iptables -I INPUT 5 -p tcp --dport 80 -j ACCEPT
  sudo iptables -I INPUT 5 -p tcp --dport 443 -j ACCEPT
  sudo iptables -I INPUT 5 -p udp --dport 443 -j ACCEPT
  sudo apt-get install -y iptables-persistent
  sudo netfilter-persistent save
fi
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443
sudo ufw --force enable

echo "== 2 GB swap (for model training spikes)"
if ! swapon --show | grep -q /swapfile; then
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
fi

sudo mkdir -p /opt/deligo
sudo chown "$USER":"$USER" /opt/deligo
echo "Done. Log out and back in so the docker group applies, then run deploy.sh."
